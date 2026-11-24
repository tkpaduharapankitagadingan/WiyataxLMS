import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { Lock, LogIn, MessageCircle, Plus, Send, Users } from 'lucide-react';
import type { ChatChannelType, ChatMessage, ChatThread, UserRole } from '../../types.ts';
import { formatAuthErrorMessage, signInWithGoogle } from '../../firebase.ts';
import {
  createOrGetChatThread,
  dispatchNotificationAndEmail,
  sendChatMessage,
  subscribeChatMessages,
  subscribeUserChatThreads,
} from '../../services/lmsService.ts';
import { useDemo } from '../../contexts/DemoContext.tsx';

interface ChatHubViewProps {
  user: User | null;
  userRole: UserRole | null;
  emailNotificationsEnabled: boolean;
  emailWebhookUrl?: string;
  emailSenderLabel?: string;
}

export function ChatHubView({
  user,
  userRole,
  emailNotificationsEnabled,
  emailWebhookUrl,
  emailSenderLabel,
}: ChatHubViewProps) {
  const { t, lang } = useDemo();
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [showNewModal, setShowNewModal] = useState(false);

  // New Thread State
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<ChatChannelType>('direct');
  const [newParticipantEmail, setNewParticipantEmail] = useState('');
  const [newParticipantRole, setNewParticipantRole] = useState<UserRole>('teacher');
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement>(null);

  const isInternal =
    userRole === 'admin' ||
    userRole === 'teacher' ||
    userRole === 'staff' ||
    userRole === 'student' ||
    userRole === 'parent';

  useEffect(() => {
    if (!user?.email || !isInternal) {
      setThreads([]);
      return;
    }
    const unsub = subscribeUserChatThreads(
      user.email,
      (rows) => {
        setThreads(rows);
        if (!activeThreadId && rows.length > 0) {
          setActiveThreadId(rows[0].id);
        }
      },
      () => {}
    );
    return unsub;
  }, [user?.email, isInternal, activeThreadId]);

  useEffect(() => {
    if (!activeThreadId || !isInternal) {
      setMessages([]);
      return;
    }
    const unsub = subscribeChatMessages(activeThreadId, setMessages, () => {});
    return unsub;
  }, [activeThreadId, isInternal]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const activeThread = useMemo(
    () => threads.find((th) => th.id === activeThreadId) || null,
    [threads, activeThreadId]
  );

  const roleLabels: Record<UserRole, string> = {
    admin: t('Kepsek / Admin', 'Principal / Admin'),
    teacher: t('Guru / Dosen', 'Teacher / Faculty'),
    staff: t('Staf / TU', 'Staff'),
    parent: t('Orang Tua / Wali', 'Parent / Guardian'),
    student: t('Siswa', 'Student'),
    public: t('Publik', 'Public'),
  };

  const handleLogin = async () => {
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(formatAuthErrorMessage(err).message);
    }
  };

  const handleCreateThread = async (e: FormEvent) => {
    e.preventDefault();
    if (!user?.email || !userRole) return;
    const targets = newParticipantEmail
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.includes('@'));
    if (targets.length === 0) {
      setErrorMsg(t('Masukkan minimal 1 email peserta yang valid.', 'Enter at least 1 valid participant email.'));
      return;
    }
    setCreating(true);
    setErrorMsg(null);
    try {
      const title =
        newTitle.trim() ||
        (newType === 'direct' ? `DM · ${targets[0]}` : `Grup ${roleLabels[newParticipantRole]}`);
      const id = await createOrGetChatThread({
        title,
        channelType: newType,
        participantEmails: [user.email.toLowerCase(), ...targets],
        allowedRoles: [userRole, newParticipantRole],
        createdByEmail: user.email,
        senderName: user.displayName || user.email.split('@')[0],
        senderRole: userRole,
        initialMessage: t('Percakapan baru dimulai.', 'New conversation started.'),
      });
      setActiveThreadId(id);
      setNewTitle('');
      setNewParticipantEmail('');
      setShowNewModal(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('Gagal membuat ruang chat.', 'Failed to create thread.'));
    } finally {
      setCreating(false);
    }
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeThread || !user?.email || !userRole || !draft.trim()) return;
    const text = draft.trim();
    setDraft('');
    setSending(true);
    try {
      await sendChatMessage({
        threadId: activeThread.id,
        senderUid: user.uid,
        senderEmail: user.email,
        senderName: user.displayName || user.email.split('@')[0],
        senderRole: userRole,
        body: text,
      });

      const recipients = activeThread.participantEmails.filter(
        (em) => em.toLowerCase() !== user.email?.toLowerCase()
      );
      for (const rec of recipients.slice(0, 5)) {
        void dispatchNotificationAndEmail({
          recipientEmail: rec,
          type: 'chat_message',
          title: `Pesan Baru dari ${user.displayName || user.email}`,
          body: `[${activeThread.title}] ${text.slice(0, 200)}`,
          targetRoute: '/chat',
          sendEmail: emailNotificationsEnabled,
          webhookUrl: emailWebhookUrl,
          senderLabel: emailSenderLabel,
        });
      }
    } finally {
      setSending(false);
    }
  };

  if (!user || !isInternal) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-4">
          <Lock className="w-10 h-10 mx-auto text-[var(--school-primary,#4F46E5)]" />
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-100">
            {t('Ruang Komunikasi Multi-Peran (/chat)', 'Multi-Role Communication Hub (/chat)')}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xl mx-auto">
            {!user
              ? t(
                  'Masuk dengan akun Google sekolah/terdaftar untuk berkomunikasi real-time antara Kepala Sekolah, Guru, Staf, Orang Tua/Wali, dan Siswa.',
                  'Sign in with a verified school account to message Principal, Faculty, Staff, Guardians, and Students.'
                )
              : t(
                  'Akun Anda saat ini berstatus Public Visitor. Hubungi Admin sekolah untuk mengaktifkan peran Siswa/Wali/Guru agar dapat mengakses obrolan internal.',
                  'Your account currently holds a Public role. Ask an administrator to activate Student, Guardian, or Faculty access for internal chat.'
                )}
          </p>
          {errorMsg && <p className="text-xs text-rose-600">{errorMsg}</p>}
          {!user && (
            <button
              type="button"
              onClick={() => void handleLogin()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              {t('Login Google Sekarang', 'Sign In with Google')}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <header className="pb-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
            {t('Komunikasi Real-Time Lintas Peran', 'Real-Time Multi-Role Chat')}
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-50">
            {t('Pesan Guru, Wali, Siswa, Kepsek & Staf', 'Faculty, Guardian, Student & Leadership Chat')}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowNewModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {t('Mulai Obrolan Baru', 'New Conversation')}
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch min-h-[540px]">
        {/* Left Sidebar: Threads */}
        <aside className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
            <span>{t('Daftar Ruang & DM', 'Channels & DMs')} ({threads.length})</span>
            <span className="font-mono text-[var(--school-primary,#4F46E5)]">
              {roleLabels[userRole]}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
            {threads.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                <Users className="w-7 h-7 mx-auto text-slate-400" />
                <p>
                  {t(
                    'Belum ada ruang percakapan. Klik "Mulai Obrolan Baru" untuk menghubungi Guru, Wali, Siswa, Staf, atau Kepala Sekolah.',
                    'No active conversations yet. Start a new DM or channel above.'
                  )}
                </p>
              </div>
            ) : (
              threads.map((th) => {
                const isActive = th.id === activeThreadId;
                return (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => setActiveThreadId(th.id)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-indigo-50/80 dark:bg-indigo-950/40'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="uppercase font-semibold text-[var(--school-accent,#0284C7)]">
                        {th.channelType}
                      </span>
                      <span className="tabular-nums font-mono">
                        {th.updatedAt.toLocaleTimeString(lang === 'en' ? 'en-US' : 'id-ID', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="font-semibold text-sm text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                      {th.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {th.lastMessageText}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Main Chat Panel */}
        <section className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col overflow-hidden">
          {activeThread ? (
            <>
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {activeThread.title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                    {activeThread.participantEmails.join(' · ')}
                  </p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-3 max-h-[420px] bg-slate-50/50 dark:bg-slate-950/40">
                {messages.map((msg) => {
                  const mine = msg.senderEmail.toLowerCase() === user.email?.toLowerCase();
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                        {msg.senderName} · {roleLabels[msg.senderRole]}
                      </span>
                      <div
                        className={`max-w-[82%] px-4 py-2.5 rounded-xl text-sm leading-relaxed whitespace-pre-line ${
                          mine
                            ? 'bg-[var(--school-primary,#4F46E5)] text-white'
                            : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {msg.body}
                      </div>
                      <span className="text-[10px] font-mono text-slate-400 mt-1 tabular-nums">
                        {msg.createdAt.toLocaleTimeString(lang === 'en' ? 'en-US' : 'id-ID', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              <form
                onSubmit={handleSend}
                className="p-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={t('Tulis pesan real-time & notifikasi web/email...', 'Write a real-time message...')}
                  className="flex-1 px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {t('Kirim', 'Send')}
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-2 text-slate-500 dark:text-slate-400">
              <MessageCircle className="w-10 h-10 text-slate-300 dark:text-slate-700" />
              <p className="text-sm">
                {t('Pilih percakapan atau buat ruang obrolan baru di sebelah kiri.', 'Select a thread or start a new conversation.')}
              </p>
            </div>
          )}
        </section>
      </div>

      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateThread}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {t('Buat Percakapan Multi-Peran', 'Start Multi-Role Chat')}
              </h3>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="text-xs text-slate-500 cursor-pointer"
              >
                {t('Tutup', 'Close')}
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Tipe Saluran', 'Channel Type')}
              </label>
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as ChatChannelType)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="direct">{t('Pesan Langsung (DM 1-on-1)', 'Direct Message (1-on-1)')}</option>
                <option value="role_channel">{t('Grup Lintas Peran (Wali-Guru-Kepsek)', 'Multi-Role Group')}</option>
                <option value="course">{t('Diskusi Kelas Virtual', 'Virtual Class Channel')}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Topik / Nama Ruang', 'Conversation Title')}
              </label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={t('Konsultasi Rapor / Koordinasi Tugas', 'Progress Consultation / Study Group')}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Peran Lawan Bicara', 'Recipient Role')}
              </label>
              <select
                value={newParticipantRole}
                onChange={(e) => setNewParticipantRole(e.target.value as UserRole)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="teacher">{roleLabels.teacher}</option>
                <option value="admin">{roleLabels.admin}</option>
                <option value="staff">{roleLabels.staff}</option>
                <option value="parent">{roleLabels.parent}</option>
                <option value="student">{roleLabels.student}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Email Google Peserta (pisahkan koma jika >1)', 'Participant Email(s), comma-separated')}
              </label>
              <input
                type="text"
                required
                value={newParticipantEmail}
                onChange={(e) => setNewParticipantEmail(e.target.value)}
                placeholder="guru@sekolah.sch.id, wali@gmail.com"
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono"
              />
            </div>

            {errorMsg && <p className="text-xs text-rose-600">{errorMsg}</p>}

            <button
              type="submit"
              disabled={creating}
              className="w-full py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              {creating ? t('Membuka ruang...', 'Opening...') : t('Buka Percakapan', 'Open Thread')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

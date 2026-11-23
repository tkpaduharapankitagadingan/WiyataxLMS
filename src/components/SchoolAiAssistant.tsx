import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Bot, RotateCcw, Send, ShieldCheck } from 'lucide-react';
import { useDemo } from '../contexts/DemoContext.tsx';

export interface AiChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  blocked?: boolean;
}

interface SchoolAiAssistantProps {
  variant?: 'widget' | 'page' | 'docs';
  schoolName?: string;
  onSwitchToTicket?: () => void;
  onNavigateDocs?: () => void;
}

const PARENT_STARTERS_ID = [
  'Bagaimana alur pendaftaran & verifikasi online tahun ini?',
  'Apa perbedaan deployment Self-Hosted dan SaaS Cloud di WiyataxLMS?',
  'Dokumen apa saja yang bisa diunduh di kalender akademik?',
  'Bagaimana cara siswa & wali mengakses rapor di Portal?',
];

const PARENT_STARTERS_EN = [
  'How does the online Admissions & verification flow work?',
  'Can WiyataxLMS run on both Self-Hosted and SaaS Cloud?',
  'Where can I download academic handbooks and schedules?',
  'How do guardians and students open progress reports in /portal?',
];

const DEVELOPER_STARTERS_ID = [
  'Bagaimana cara mengambil data agenda & berita via /api/public-v1?',
  'Apa format header X-API-Key dan batas rate limit-nya?',
  'Bagaimana cara memakai /api/cdn-gateway dengan aman?',
  'Data sensitif apa saja yang dilindungi dari Public API?',
];

const DEVELOPER_STARTERS_EN = [
  'How do I fetch events & posts from /api/public-v1?',
  'What are the X-API-Key header format and rate limits?',
  'How does /api/cdn-gateway validate trusted media origins?',
  'Which private collections stay isolated from public endpoints?',
];

export function SchoolAiAssistant({
  variant = 'page',
  schoolName,
  onSwitchToTicket,
  onNavigateDocs,
}: SchoolAiAssistantProps) {
  const { lang, t, deployMode, tenant } = useDemo();
  const mode = variant === 'docs' ? 'developer' : 'parent';
  const activeInstitution = schoolName || tenant.settings.schoolName;

  const starterPrompts =
    mode === 'developer'
      ? lang === 'en'
        ? DEVELOPER_STARTERS_EN
        : DEVELOPER_STARTERS_ID
      : lang === 'en'
        ? PARENT_STARTERS_EN
        : PARENT_STARTERS_ID;

  const welcomeMessage =
    mode === 'developer'
      ? lang === 'en'
        ? `Hello Developer. I am the WiyataxLMS Technical AI Assistant for ${activeInstitution}. Ask about /api/public-v1, X-API-Key headers, CDN Gateway rules, webhooks, or SaaS/Self-Hosted architecture.`
        : `Halo Rekan Pengembang. Saya Asisten AI Teknis WiyataxLMS untuk ${activeInstitution}. Tanyakan cara integrasi /api/public-v1, header X-API-Key, CDN Gateway, webhook, atau arsitektur SaaS & Self-Hosted.`
      : lang === 'en'
        ? `Hello! I am the WiyataxLMS Virtual Assistant for ${activeInstitution}. Ask about online admissions, schedules, Student Portal access codes, downloadable guides, or public API docs.`
        : `Halo! Saya Asisten Virtual WiyataxLMS untuk ${activeInstitution}. Silakan tanyakan info pendaftaran online, kalender akademik, unduhan panduan, cara akses Portal Siswa, atau dokumentasi API publik.`;

  const [messages, setMessages] = useState<AiChatMessage[]>([
    { id: 'welcome', role: 'model', text: welcomeMessage },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === 'welcome'
        ? [{ id: 'welcome', role: 'model', text: welcomeMessage }]
        : prev
    );
  }, [welcomeMessage]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  const sendPrompt = async (rawPrompt: string, isRetry = false) => {
    const trimmed = rawPrompt.trim();
    if (!trimmed || loading) return;

    let nextThread = messages;
    if (!isRetry) {
      const userMsg: AiChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: trimmed,
      };
      nextThread = [...messages, userMsg];
      setMessages(nextThread);
      setInput('');
    }

    setErrorMsg(null);
    setLastFailedPrompt(null);
    setLoading(true);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20_000);

    try {
      const payloadMessages = nextThread
        .filter((m) => m.id !== 'welcome')
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await fetch('/api/gemini/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          lang,
          deployMode,
          schoolName: activeInstitution,
          messages: payloadMessages,
        }),
        signal: controller.signal,
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          t(
            `Server mengembalikan respons non-JSON (HTTP ${res.status}). Pastikan endpoint /api/gemini/chat aktif.`,
            `Server returned non-JSON response (HTTP ${res.status}). Ensure /api/gemini/chat is available.`
          )
        );
      }

      const data = (await res.json()) as {
        reply?: string;
        error?: string;
        blockedByGuardrail?: boolean;
      };

      if (!res.ok) {
        throw new Error(
          data.error ||
            t(
              `Gagal menghubungi Asisten AI (HTTP ${res.status}).`,
              `AI Assistant request failed (HTTP ${res.status}).`
            )
        );
      }

      if (!data.reply?.trim()) {
        throw new Error(
          t(
            'Server AI mengembalikan respons kosong. Silakan coba ulangi pertanyaan.',
            'AI server returned an empty response. Please try asking again.'
          )
        );
      }

      const botMsg: AiChatMessage = {
        id: `m-${Date.now()}`,
        role: 'model',
        text: data.reply,
        blocked: Boolean(data.blockedByGuardrail),
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setErrorMsg(
          t(
            'Permintaan ke Asisten AI melebihi batas waktu (20 detik). Silakan tekan Coba Lagi atau gunakan tab FAQ statis.',
            'AI request timed out after 20s. Please retry or check the static FAQ list.'
          )
        );
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t(
                'Koneksi ke Asisten AI terganggu. Silakan coba kembali.',
                'Connection to AI Assistant failed. Please try again.'
              )
        );
      }
      setLastFailedPrompt(trimmed);
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  const handleReset = () => {
    setMessages([{ id: 'welcome', role: 'model', text: welcomeMessage }]);
    setInput('');
    setErrorMsg(null);
    setLastFailedPrompt(null);
  };

  const scrollHeightClass =
    variant === 'widget' ? 'h-[235px]' : variant === 'docs' ? 'h-[320px]' : 'h-[340px]';

  return (
    <div className="flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      {/* Header strip */}
      <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[var(--school-primary,#4F46E5)] text-white flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
              {mode === 'developer'
                ? t('Panel Uji Asisten AI & Dokumentasi API', 'AI Technical & API Assistant')
                : t('Asisten Virtual Tanya Jawab Kampus', 'WiyataxLMS Virtual FAQ Assistant')}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {t(
                'Terindeks dari Admisi, FAQ, Berita, Kalender, Unduhan & Public API',
                'Indexed from Admissions, FAQ, News, Calendar, Downloads & Public API'
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReset}
          title={t('Mulai percakapan baru', 'Start new conversation')}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:text-[var(--school-primary,#4F46E5)] hover:border-[var(--school-primary,#4F46E5)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          Reset
        </button>
      </div>

      {/* Starter Prompt Suggestions */}
      <div className="px-4 py-2.5 bg-slate-50/70 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5">
        {starterPrompts.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={loading}
            onClick={() => void sendPrompt(prompt)}
            className="text-left px-2.5 py-1 text-[11px] font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-md hover:border-[var(--school-primary,#4F46E5)] hover:text-[var(--school-primary,#4F46E5)] dark:hover:text-indigo-300 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Scrollable Conversation History */}
      <div
        className={`${scrollHeightClass} overflow-y-auto px-4 py-3.5 space-y-3 bg-slate-50/40 dark:bg-slate-950/40 text-xs sm:text-sm`}
      >
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[88%] rounded-xl px-3.5 py-2.5 leading-relaxed whitespace-pre-wrap ${
                  isUser
                    ? 'bg-[var(--school-primary,#4F46E5)] text-white'
                    : msg.blocked
                      ? 'bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                      : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100'
                }`}
              >
                <p className="text-[11px] font-semibold mb-1 opacity-75">
                  {isUser
                    ? mode === 'developer'
                      ? 'Developer'
                      : t('Anda', 'You')
                    : 'WiyataxLMS AI'}
                </p>
                <div className="text-xs sm:text-[13px]">{msg.text}</div>
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="flex justify-start">
            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-400">
              {t(
                'Asisten AI sedang mencari rujukan informasi institusi...',
                'AI Assistant is checking knowledge base references...'
              )}
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 rounded-lg p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>{errorMsg}</span>
            {lastFailedPrompt && (
              <button
                type="button"
                onClick={() => void sendPrompt(lastFailedPrompt, true)}
                className="px-2.5 py-1 bg-white dark:bg-slate-900 border border-red-300 dark:border-red-700 text-red-900 dark:text-red-200 font-semibold rounded hover:bg-red-100 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t('Coba Lagi', 'Retry')}
              </button>
            )}
          </div>
        )}

        <div ref={listEndRef} />
      </div>

      {/* Prompt Input + Guardrails Caption */}
      <form
        onSubmit={handleSubmit}
        className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 space-y-2"
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={1200}
            placeholder={
              mode === 'developer'
                ? t(
                    'Tanyakan endpoint API, X-API-Key, webhook, atau CDN...',
                    'Ask about API endpoints, X-API-Key, webhooks, or CDN...'
                  )
                : t(
                    'Tanyakan pendaftaran, jadwal, unduhan, atau portal siswa...',
                    'Ask about admissions, schedules, downloads, or portal...'
                  )
            }
            aria-label={t('Ketik pertanyaan untuk Asisten AI', 'Type question for AI Assistant')}
            className="flex-1 min-w-0 px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-[var(--school-primary,#4F46E5)]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[var(--school-primary,#4F46E5)] text-white text-xs sm:text-sm font-semibold rounded-lg hover:opacity-95 transition-opacity disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('Kirim', 'Send')}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--school-accent,#0284C7)] shrink-0" aria-hidden="true" />
            {t(
              'Dibatasi khusus informasi resmi institusi & dokumentasi API.',
              'Guardrailed for official institutional knowledge & API docs only.'
            )}
          </span>
          <div className="flex items-center gap-3">
            {onSwitchToTicket && (
              <button
                type="button"
                onClick={onSwitchToTicket}
                className="font-semibold text-[var(--school-primary,#4F46E5)] dark:text-indigo-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                {t('Buat Tiket', 'Create Ticket')}
              </button>
            )}
            {onNavigateDocs && (
              <button
                type="button"
                onClick={onNavigateDocs}
                className="font-semibold text-[var(--school-accent,#0284C7)] hover:underline cursor-pointer whitespace-nowrap"
              >
                {t('Docs API (/docs)', 'API Docs (/docs)')}
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}

import { useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { LogIn, MessageSquare, Send, Trash2 } from 'lucide-react';
import type { PostComment, UserRole } from '../types.ts';
import { signInWithGoogle, formatAuthErrorMessage } from '../firebase.ts';
import {
  addTargetComment,
  hideOrDeleteComment,
  subscribeTargetComments,
} from '../services/lmsService.ts';
import { useDemo } from '../contexts/DemoContext.tsx';

interface CommentSectionProps {
  targetType: 'post' | 'student_publication';
  targetId: string;
  enabled: boolean;
  user: User | null;
  userRole: UserRole | null;
  displayName?: string;
}

export function CommentSection({
  targetType,
  targetId,
  enabled,
  user,
  userRole,
  displayName,
}: CommentSectionProps) {
  const { t, lang } = useDemo();
  const [comments, setComments] = useState<PostComment[]>([]);
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !targetId) return;
    const unsub = subscribeTargetComments(
      targetType,
      targetId,
      (rows) => setComments(rows),
      () => {}
    );
    return unsub;
  }, [enabled, targetType, targetId]);

  if (!enabled) return null;

  const canModerate = userRole === 'admin' || userRole === 'teacher';

  const handleLoginPublic = async () => {
    setAuthLoading(true);
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const info = formatAuthErrorMessage(err);
      setErrorMsg(info.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !body.trim()) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await addTargetComment({
        targetType,
        targetId,
        authorUid: user.uid,
        authorName: displayName || user.displayName || user.email?.split('@')[0] || 'Pengunjung',
        authorRole: userRole || 'public',
        body: body.trim(),
      });
      setBody('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('Gagal mengirim komentar.', 'Failed to post comment.'));
    } finally {
      setSubmitting(false);
    }
  };

  const roleLabel = (role: UserRole): string => {
    if (role === 'admin') return 'Admin';
    if (role === 'teacher') return t('Pengajar', 'Instructor');
    if (role === 'staff') return t('Staf', 'Staff');
    if (role === 'parent') return t('Wali', 'Guardian');
    if (role === 'student') return t('Siswa', 'Student');
    return t('Publik', 'Public Visitor');
  };

  return (
    <section className="max-w-2xl mx-auto mt-12 pt-8 border-t border-slate-200 dark:border-slate-800 space-y-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-[var(--school-primary,#4F46E5)]" aria-hidden="true" />
          {t('Diskusi & Komentar Pembaca', 'Reader Discussion')} ({comments.length})
        </h2>
      </div>

      {user ? (
        <form onSubmit={handleSubmit} className="space-y-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              {t('Berkomentar sebagai', 'Commenting as')}{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                {displayName || user.displayName || user.email}
              </strong>{' '}
              · {roleLabel(userRole || 'public')}
            </span>
          </div>
          <textarea
            rows={3}
            required
            maxLength={1500}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={t(
              'Tulis pertanyaan, apresiasi, atau tanggapan konstruktif...',
              'Write a constructive comment or question...'
            )}
            className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
          />
          {errorMsg && <p className="text-xs text-rose-600 dark:text-rose-400">{errorMsg}</p>}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting || !body.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              {submitting ? t('Mengirim...', 'Sending...') : t('Kirim Komentar', 'Post Comment')}
            </button>
          </div>
        </form>
      ) : (
        <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t('Masuk dengan Google untuk Berkomentar', 'Sign in with Google to Comment')}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {t(
                'Pengunjung umum otomatis mendapat peran Public terverifikasi dan tetap terisolasi dari data internal siswa.',
                'Visitors automatically receive a verified Public role isolated from internal student records.'
              )}
            </p>
          </div>
          <button
            type="button"
            disabled={authLoading}
            onClick={() => void handleLoginPublic()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg shrink-0 cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
            {authLoading ? t('Menghubungkan...', 'Connecting...') : t('Login Google (Publik)', 'Google Sign-In')}
          </button>
        </div>
      )}

      {comments.length > 0 && (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          {comments.map((c) => {
            const canDelete = canModerate || (user && user.uid === c.authorUid);
            return (
              <div key={c.id} className="p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {c.authorName}{' '}
                    <span className="font-normal text-[var(--school-accent,#0284C7)]">
                      · {roleLabel(c.authorRole)}
                    </span>
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {c.createdAt.toLocaleDateString(lang === 'en' ? 'en-US' : 'id-ID')}
                    </span>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => void hideOrDeleteComment(c.id)}
                        className="text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {c.body}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

import { useEffect, useState } from 'react';
import { Bell, Check, Mail } from 'lucide-react';
import type { AppNotification, RouteView } from '../types.ts';
import {
  markNotificationRead,
  subscribeUserNotifications,
} from '../services/lmsService.ts';
import { useDemo } from '../contexts/DemoContext.tsx';

interface NotificationBellProps {
  userEmail: string | null | undefined;
  onNavigate: (view: RouteView, opts?: { courseId?: string }) => void;
}

export function NotificationBell({ userEmail, onNavigate }: NotificationBellProps) {
  const { t, lang } = useDemo();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);

  useEffect(() => {
    if (!userEmail) {
      setItems([]);
      return;
    }
    const unsub = subscribeUserNotifications(
      userEmail,
      (rows) => setItems(rows),
      () => {}
    );
    return unsub;
  }, [userEmail]);

  if (!userEmail) return null;

  const unreadCount = items.filter((n) => !n.read).length;

  const handleOpenNotif = async (notif: AppNotification) => {
    if (!notif.read) {
      await markNotificationRead(notif.id).catch(() => {});
    }
    setOpen(false);
    if (notif.targetRoute.startsWith('/class/')) {
      onNavigate('class', { courseId: notif.targetRoute.slice('/class/'.length) });
    } else if (notif.targetRoute.startsWith('/class')) {
      onNavigate('class');
    } else if (notif.targetRoute.startsWith('/chat')) {
      onNavigate('chat');
    } else if (notif.targetRoute.startsWith('/u')) {
      onNavigate('creator');
    } else if (notif.targetRoute.startsWith('/opac')) {
      onNavigate('opac');
    } else {
      onNavigate('news');
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={t('Kotak Notifikasi', 'Notifications Inbox')}
        aria-expanded={open}
        className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-[var(--school-primary,#4F46E5)] transition-colors cursor-pointer"
      >
        <Bell className="w-4 h-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold tabular-nums flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              {t('Notifikasi Akademik', 'Academic Notifications')} ({unreadCount})
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {t('Tutup', 'Close')}
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
            {items.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                {t('Belum ada notifikasi baru.', 'No notifications yet.')}
              </div>
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  className={`p-3.5 text-left transition-colors ${
                    n.read ? 'bg-white dark:bg-slate-900' : 'bg-indigo-50/60 dark:bg-indigo-950/30'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void handleOpenNotif(n)}
                      className="text-left flex-1 cursor-pointer"
                    >
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {n.title}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                        {n.body}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400 mt-1 tabular-nums flex items-center gap-2">
                        <span>
                          {n.createdAt.toLocaleDateString(lang === 'en' ? 'en-US' : 'id-ID')}
                        </span>
                        {n.emailStatus === 'sent' && (
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                            <Mail className="w-3 h-3" /> Email terkirim
                          </span>
                        )}
                      </p>
                    </button>
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => void markNotificationRead(n.id)}
                        title={t('Tandai dibaca', 'Mark as read')}
                        className="p-1 text-slate-500 hover:text-[var(--school-primary,#4F46E5)] cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

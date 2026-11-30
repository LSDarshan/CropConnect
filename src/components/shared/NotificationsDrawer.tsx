import { Bell, CheckCheck, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

interface NotificationsDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function NotificationsDrawer({ open, onClose }: NotificationsDrawerProps) {
  const { notifications, unreadCount, markNotificationAsRead, markAllNotificationsAsRead } =
    useAuth();
  const { t } = useLanguage();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={t.notificationsTitle}
    >
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-emerald-800" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900">{t.notificationsTitle}</h2>
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllNotificationsAsRead()}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
              >
                <CheckCheck className="h-4 w-4" aria-hidden="true" />
                <span>{t.markAllRead}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {notifications.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">{t.noNotifications}</p>
          ) : (
            <ul className="space-y-3">
              {notifications.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => void markNotificationAsRead(n.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                      n.isRead
                        ? 'border-slate-200 bg-white text-slate-700'
                        : 'border-emerald-300 bg-emerald-50/70 text-slate-900'
                    }`}
                  >
                    <p className="text-sm font-bold">{n.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">{n.message}</p>
                    <p className="font-numeric mt-2 text-xs text-slate-400">
                      {n.createdAt.replace('T', ' ').slice(0, 16)}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

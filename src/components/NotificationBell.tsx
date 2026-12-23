import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCheck,
  Coins,
  MessageSquare,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';

export interface AppNotificationItem {
  id: string;
  recipient: string;
  title: string;
  body: string;
  type: 'topup' | 'chat' | 'purchase_request' | 'system';
  read: boolean;
  createdAt: string;
}

interface NotificationBellProps {
  notifications: AppNotificationItem[];
  unreadCount: number;
  onMarkRead: (id?: string, all?: boolean) => Promise<void>;
  onDeleteNotification?: (id: string) => Promise<void>;
  onClearAllNotifications?: () => Promise<void>;
  onOpenChat: () => void;
  onOpenAdmin?: () => void;
  isAdmin?: boolean;
}

function getTypeIcon(type: AppNotificationItem['type']) {
  switch (type) {
    case 'topup':
      return <Coins className="w-4 h-4 text-[#0F7B53] shrink-0" />;
    case 'chat':
      return <MessageSquare className="w-4 h-4 text-[#1D9BF0] shrink-0" />;
    case 'purchase_request':
      return <ShoppingBag className="w-4 h-4 text-[#D61F26] shrink-0" />;
    default:
      return <ShieldCheck className="w-4 h-4 text-[#0A0A0A] shrink-0" />;
  }
}

export function NotificationBell({
  notifications,
  unreadCount,
  onMarkRead,
  onDeleteNotification,
  onClearAllNotifications,
  onOpenChat,
  onOpenAdmin,
  isAdmin,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'denied'
  );
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const requestBrowserPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
    } catch {
      // Ignore permission rejection errors
    }
  };

  const handleBellClick = async () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      await requestBrowserPermission();
    } else if (typeof window !== 'undefined' && 'Notification' in window) {
      setPermission(Notification.permission);
    }
  };

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  return (
    <div ref={popoverRef} className="relative">
      <button
        type="button"
        onClick={handleBellClick}
        aria-label="Notifikasi & Izin Browser"
        title="Notifikasi & Aktifkan Izin Notifikasi"
        className="relative manga-btn-paper p-2 inline-flex items-center justify-center cursor-pointer"
      >
        {unreadCount > 0 ? (
          <BellRing className="w-4 h-4 text-[#D61F26]" />
        ) : (
          <Bell className="w-4 h-4 text-[#0A0A0A]" />
        )}
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-[#D61F26] text-white border border-[#0A0A0A] font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <>
            {/* Mobile backdrop so popover is easy to close & cleanly elevated */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-40 bg-[#0A0A0A]/50 sm:hidden"
              aria-hidden="true"
            />

            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 5, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 480, damping: 34, mass: 0.7 }}
              role="dialog"
              aria-label="Daftar Notifikasi"
              className="fixed inset-x-3 top-[98px] max-h-[calc(100dvh-118px)] sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-[380px] sm:max-h-[520px] flex flex-col bg-[#FFFFFF] border-[3px] border-[#0A0A0A] shadow-[6px_6px_0px_#0A0A0A] z-50 overflow-hidden will-change-transform"
            >
              <div className="bg-[#0A0A0A] text-[#FAF8F3] px-4 py-3 flex items-center justify-between gap-2 border-b-[3px] border-[#0A0A0A] shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <Bell className="w-4 h-4 text-[#FF6B6B] shrink-0" />
                  <span className="font-display text-sm truncate">Notifikasi</span>
                  {unreadCount > 0 && (
                    <span className="manga-stamp px-1.5 py-0.5 text-[10px] shrink-0">
                      {unreadCount} baru
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => onMarkRead(undefined, true)}
                      className="font-mono text-[10px] font-bold px-2 py-1 bg-white/15 hover:bg-white/25 text-white border border-white/30 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      title="Tandai semua sudah dibaca"
                    >
                      <CheckCheck className="w-3 h-3" />
                      <span>Baca Semua</span>
                    </button>
                  )}
                  {isAdmin && onClearAllNotifications && notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onClearAllNotifications()}
                      className="font-mono text-[10px] font-bold px-2 py-1 bg-[#D61F26] hover:bg-[#b71920] text-white border border-white/40 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      title="Hapus semua notifikasi di semua user & admin"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Hapus Semua</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Tutup notifikasi"
                    className="p-1 border border-white/30 text-white hover:bg-[#D61F26] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Browser Notification Permission Bar */}
              {typeof window !== 'undefined' && 'Notification' in window && (
                <div
                  className={`px-3.5 py-2.5 border-b-2 border-[#0A0A0A] flex items-center justify-between gap-2 text-[11px] font-bold shrink-0 ${
                    permission === 'granted'
                      ? 'bg-[#E9F7F1] text-[#0F7B53]'
                      : permission === 'denied'
                      ? 'bg-[#FDECEC] text-[#D61F26]'
                      : 'bg-[#FFF5E5] text-[#0A0A0A]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    {permission === 'granted' ? (
                      <BellRing className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <BellOff className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">
                      {permission === 'granted'
                        ? 'Notifikasi Browser Aktif'
                        : permission === 'denied'
                        ? 'Izin notifikasi diblokir browser'
                        : 'Aktifkan notifikasi perangkat Anda'}
                    </span>
                  </div>
                  {permission === 'default' && (
                    <button
                      type="button"
                      onClick={requestBrowserPermission}
                      className="px-2 py-1 bg-[#D61F26] text-white border border-[#0A0A0A] font-mono text-[10px] shrink-0 cursor-pointer"
                    >
                      Aktifkan
                    </button>
                  )}
                </div>
              )}

              {/* Scrollable Notification List */}
              <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[#0A0A0A]/15 screentone-light bg-[#FFFFFF]">
                {notifications.length === 0 ? (
                  <div className="px-5 py-10 text-center space-y-1.5 bg-[#FFFFFF]">
                    <p className="font-display text-sm text-[#0A0A0A]">Belum Ada Notifikasi</p>
                    <p className="text-xs text-[#52504A] leading-relaxed">
                      Balasan Live Chat dan pengumuman resmi dari Admin akan tampil di sini.
                    </p>
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`w-full px-4 py-3.5 flex items-start gap-2.5 transition-colors ${
                        n.read ? 'bg-[#FFFFFF] hover:bg-[#FAF8F3]' : 'bg-[#FFF9E6] hover:bg-[#FFF2C9]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (!n.read) onMarkRead(n.id, false);
                          if (n.type === 'chat') {
                            setOpen(false);
                            onOpenChat();
                          } else if (n.type === 'purchase_request' && isAdmin && onOpenAdmin) {
                            setOpen(false);
                            onOpenAdmin();
                          }
                        }}
                        className="flex-1 min-w-0 flex items-start gap-3 text-left cursor-pointer"
                      >
                        <div className="mt-0.5 p-1.5 bg-[#FAF8F3] border border-[#0A0A0A] shrink-0">
                          {getTypeIcon(n.type)}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-[#0A0A0A] leading-snug break-words">
                              {n.title}
                            </span>
                            {!n.read && (
                              <span className="w-2.5 h-2.5 rounded-full bg-[#D61F26] border border-[#0A0A0A] shrink-0 mt-0.5" />
                            )}
                          </div>
                          <p className="text-[11px] text-[#35332E] leading-relaxed break-words">
                            {n.body}
                          </p>
                          <div className="font-mono text-[10px] text-[#7A7770]">
                            {formatTime(n.createdAt)}
                          </div>
                        </div>
                      </button>
                      {isAdmin && onDeleteNotification && (
                        <button
                          type="button"
                          onClick={() => onDeleteNotification(n.id)}
                          aria-label="Hapus notifikasi ini untuk semua"
                          title="Hapus notifikasi (bersih di semua user & admin)"
                          className="p-1.5 border border-[#0A0A0A]/30 text-[#D61F26] hover:bg-[#D61F26] hover:text-white shrink-0 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

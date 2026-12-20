import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Coins,
  Loader2,
  MessageSquare,
  Send,
  User as UserIcon,
  X,
} from 'lucide-react';

export interface ChatMessageItem {
  id: string;
  threadEmail: string;
  senderRole: 'admin' | 'user';
  senderEmail: string;
  senderName: string;
  text: string;
  createdAt: string;
  readByAdmin?: boolean;
  readByUser?: boolean;
}

export interface ChatThreadItem {
  email: string;
  name: string;
  lastText: string;
  lastAt: string;
  unreadCount: number;
  limitBalance: number;
}

interface LiveChatDrawerProps {
  open: boolean;
  isAdmin: boolean;
  currentUserEmail: string;
  authHeader: string;
  initialTargetEmail?: string;
  onClose: () => void;
  onOpenAddLimit?: (email: string) => void;
  onChatRead?: () => void;
}

export function LiveChatDrawer({
  open,
  isAdmin,
  currentUserEmail,
  authHeader,
  initialTargetEmail,
  onClose,
  onOpenAddLimit,
  onChatRead,
}: LiveChatDrawerProps) {
  const [threads, setThreads] = useState<ChatThreadItem[]>([]);
  const [activeEmail, setActiveEmail] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    if (isAdmin) {
      if (initialTargetEmail) {
        setActiveEmail(initialTargetEmail.toLowerCase());
      }
    } else {
      setActiveEmail(currentUserEmail.toLowerCase());
    }
  }, [open, isAdmin, initialTargetEmail, currentUserEmail]);

  const buildHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { 'X-Requested-With': 'GalaxyHub' };
    if (authHeader) h.Authorization = authHeader;
    return h;
  }, [authHeader]);

  const fetchThreads = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const resp = await fetch('/api/chat/threads', {
        credentials: 'same-origin',
        headers: buildHeaders(),
      });
      if (!resp.ok) return;
      const data = await resp.json();
      if (Array.isArray(data.threads)) {
        setThreads(data.threads);
        setActiveEmail((prev) => {
          if (prev) return prev;
          return data.threads[0]?.email || '';
        });
      }
    } catch {
      // Ignore transient error
    }
  }, [isAdmin, buildHeaders]);

  const fetchMessages = useCallback(
    async (silent = false) => {
      const target = isAdmin ? activeEmail : currentUserEmail.toLowerCase();
      if (!target) {
        setMessages([]);
        return;
      }
      if (!silent) setLoading(true);
      try {
        const qs = isAdmin ? `?userEmail=${encodeURIComponent(target)}` : '';
        const resp = await fetch(`/api/chat/messages${qs}`, {
          credentials: 'same-origin',
          headers: buildHeaders(),
        });
        if (!resp.ok) return;
        const data = await resp.json();
        if (Array.isArray(data.messages)) {
          setMessages(data.messages);
          onChatRead?.();
        }
      } catch {
        // Ignore transient error
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [isAdmin, activeEmail, currentUserEmail, buildHeaders, onChatRead]
  );

  useEffect(() => {
    if (!open) return;
    if (isAdmin) fetchThreads();
    fetchMessages(false);
    const interval = window.setInterval(() => {
      if (isAdmin) fetchThreads();
      fetchMessages(true);
    }, 5000);
    return () => window.clearInterval(interval);
  }, [open, isAdmin, activeEmail, fetchThreads, fetchMessages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, open]);

  const handleSend = async (textToSend?: string) => {
    const clean = (textToSend ?? draft).trim();
    if (!clean) return;
    if (isAdmin && !activeEmail) {
      setError('Pilih user terlebih dahulu untuk membalas chat.');
      return;
    }
    setSending(true);
    setError('');
    try {
      const resp = await fetch('/api/chat/messages', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          ...buildHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: clean,
          targetEmail: isAdmin ? activeEmail : undefined,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setError(data.error || 'Gagal mengirim pesan.');
        return;
      }
      if (!textToSend) setDraft('');
      if (data.message) {
        setMessages((prev) => [...prev, data.message as ChatMessageItem]);
      } else {
        await fetchMessages(true);
      }
      if (isAdmin) fetchThreads();
    } catch {
      setError('Gagal menghubungi server chat.');
    } finally {
      setSending(false);
    }
  };

  const formatClock = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 bg-[#0A0A0A]/70 backdrop-blur-[2px] flex justify-end"
          role="dialog"
          aria-modal="true"
          onClick={onClose}
        >
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${
              isAdmin ? 'max-w-2xl' : 'max-w-md'
            } h-full bg-[#FAF8F3] border-l-[3px] border-[#0A0A0A] shadow-[-8px_0px_0px_#0A0A0A] flex flex-col`}
          >
            {/* Header */}
            <div className="bg-[#0A0A0A] text-[#FAF8F3] px-4 py-3.5 flex items-center justify-between gap-3 border-b-[3px] border-[#0A0A0A] shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <MessageSquare className="w-5 h-5 text-[#19C37D] shrink-0" />
                <div className="min-w-0">
                  <div className="font-display text-base leading-tight truncate">
                    {isAdmin ? 'Live Chat Admin · Inbox User' : 'Live Chat Admin GalaxyHub'}
                  </div>
                  <div className="font-mono text-[10px] text-[#DCDAD2] truncate">
                    {isAdmin
                      ? activeEmail || 'Pilih user untuk membalas'
                      : 'Tanya bantuan, order, atau konfirmasi TopUp Limit'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isAdmin && activeEmail && onOpenAddLimit && (
                  <button
                    type="button"
                    onClick={() => onOpenAddLimit(activeEmail)}
                    className="px-2.5 py-1.5 bg-[#0F7B53] text-white border border-white/40 font-mono text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Coins className="w-3 h-3" />
                    <span>+ Limit</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup Live Chat"
                  className="p-1.5 border border-white/40 text-white hover:bg-[#D61F26] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 flex min-h-0">
              {/* Admin Threads Sidebar */}
              {isAdmin && (
                <aside className="w-[180px] sm:w-[220px] border-r-2 border-[#0A0A0A] bg-[#ECEAE3] overflow-y-auto shrink-0">
                  <div className="px-3 py-2 border-b border-[#0A0A0A]/20 font-mono text-[10px] font-bold text-[#52504A] uppercase">
                    Daftar Chat ({threads.length})
                  </div>
                  {threads.length === 0 ? (
                    <div className="p-3 text-xs text-[#52504A]">
                      Belum ada pesan masuk dari user.
                    </div>
                  ) : (
                    threads.map((t) => {
                      const active = activeEmail === t.email;
                      return (
                        <button
                          key={t.email}
                          type="button"
                          onClick={() => setActiveEmail(t.email)}
                          className={`w-full text-left px-3 py-2.5 border-b border-[#0A0A0A]/15 cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#0A0A0A] text-[#FAF8F3]'
                              : 'bg-transparent text-[#0A0A0A] hover:bg-[#FFFFFF]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold truncate">{t.name}</span>
                            {t.unreadCount > 0 && (
                              <span className="px-1.5 py-0.5 bg-[#D61F26] text-white font-mono text-[9px] font-bold shrink-0">
                                {t.unreadCount}
                              </span>
                            )}
                          </div>
                          <div
                            className={`font-mono text-[10px] truncate mt-0.5 ${
                              active ? 'text-[#DCDAD2]' : 'text-[#52504A]'
                            }`}
                          >
                            {t.lastText}
                          </div>
                          <div
                            className={`font-mono text-[9px] mt-1 ${
                              active ? 'text-[#19C37D]' : 'text-[#0F7B53]'
                            }`}
                          >
                            Limit: {t.limitBalance.toLocaleString('id-ID')}
                          </div>
                        </button>
                      );
                    })
                  )}
                </aside>
              )}

              {/* Message Feed */}
              <div className="flex-1 flex flex-col min-w-0">
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {loading && messages.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs font-mono text-[#52504A] gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Memuat percakapan...</span>
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-3">
                      <div className="w-12 h-12 bg-[#FFFFFF] border-2 border-[#0A0A0A] shadow-[3px_3px_0px_#0A0A0A] flex items-center justify-center">
                        <UserIcon className="w-6 h-6 text-[#0A0A0A]" />
                      </div>
                      <p className="font-display text-sm text-[#0A0A0A]">
                        {isAdmin ? 'Belum ada pesan pada percakapan ini' : 'Mulai Chat dengan Admin'}
                      </p>
                      <p className="text-xs text-[#52504A] max-w-xs leading-relaxed">
                        {isAdmin
                          ? 'Pilih salah satu thread di kiri atau buka menu Admin Panel untuk mengirim pesan ke user.'
                          : 'Kirim pesan jika butuh bantuan endpoint, konfirmasi pembayaran, atau TopUp Limit.'}
                      </p>
                    </div>
                  ) : (
                    messages.map((m) => {
                      const isMine = isAdmin ? m.senderRole === 'admin' : m.senderRole === 'user';
                      return (
                        <div
                          key={m.id}
                          className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[85%] px-3.5 py-2.5 border-2 border-[#0A0A0A] text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words ${
                              isMine
                                ? 'bg-[#0A0A0A] text-[#FAF8F3] shadow-[3px_3px_0px_#D61F26]'
                                : 'bg-[#FFFFFF] text-[#0A0A0A] shadow-[3px_3px_0px_#0A0A0A]'
                            }`}
                          >
                            <div
                              className={`font-mono text-[10px] font-bold mb-1 ${
                                isMine ? 'text-[#FF6B6B]' : 'text-[#0F7B53]'
                              }`}
                            >
                              {m.senderRole === 'admin' ? 'ADMIN GALAXYHUB' : m.senderName}
                            </div>
                            {m.text}
                          </div>
                          <span className="font-mono text-[9px] text-[#7A7770] mt-1">
                            {formatClock(m.createdAt)}
                          </span>
                        </div>
                      );
                    })
                  )}
                  <div ref={endRef} />
                </div>

                {/* Quick Prompt Chip for User */}
                {!isAdmin && (
                  <div className="px-4 py-2 border-t border-[#0A0A0A]/15 bg-[#ECEAE3] flex items-center gap-2 overflow-x-auto">
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => handleSend('Halo Admin, saya mau TopUp Limit akun GalaxyHub.')}
                      className="px-3 py-1 bg-[#FFFFFF] border-2 border-[#0A0A0A] text-[11px] font-bold text-[#0A0A0A] hover:bg-[#D61F26] hover:text-white whitespace-nowrap cursor-pointer transition-colors"
                    >
                      + Saya mau TopUp Limit
                    </button>
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => handleSend('Halo Admin, mohon bantu cek endpoint yang sedang error.')}
                      className="px-3 py-1 bg-[#FFFFFF] border-2 border-[#0A0A0A] text-[11px] font-bold text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white whitespace-nowrap cursor-pointer transition-colors"
                    >
                      Tanya Bantuan API
                    </button>
                  </div>
                )}

                {error && (
                  <div className="px-4 py-2 bg-[#D61F26] text-white text-xs font-bold border-t-2 border-[#0A0A0A]">
                    {error}
                  </div>
                )}

                {/* Input Bar */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                  className="p-3 bg-[#FFFFFF] border-t-[3px] border-[#0A0A0A] flex items-center gap-2 shrink-0"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={
                      isAdmin
                        ? activeEmail
                          ? 'Ketik balasan untuk user...'
                          : 'Pilih user di sebelah kiri...'
                        : 'Ketik pesan ke Admin...'
                    }
                    disabled={sending || (isAdmin && !activeEmail)}
                    className="manga-input flex-1 px-3 py-2 text-sm font-medium disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim() || (isAdmin && !activeEmail)}
                    className="manga-btn-crimson px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {sending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span className="hidden sm:inline">Kirim</span>
                  </button>
                </form>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

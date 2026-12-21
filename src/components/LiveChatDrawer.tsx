import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, MessageSquare, Send, User as UserIcon, X } from 'lucide-react';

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
}

interface LiveChatDrawerProps {
  open: boolean;
  isAdmin: boolean;
  currentUserEmail: string;
  authHeader: string;
  initialTargetEmail?: string;
  onClose: () => void;
  onChatRead?: () => void;
}

export function LiveChatDrawer({
  open,
  isAdmin,
  currentUserEmail,
  authHeader,
  initialTargetEmail,
  onClose,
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
        setActiveEmail((prev) => prev || data.threads[0]?.email || '');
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

  // Prevent background page scroll while drawer is open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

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
          className="fixed inset-0 z-50 bg-[#0A0A0A]/75 backdrop-blur-[2px] flex items-end sm:items-center justify-end sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Live Chat GalaxyHub"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: '100%', opacity: 0.9 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.9 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${
              isAdmin ? 'sm:max-w-2xl' : 'sm:max-w-md'
            } h-[100dvh] sm:h-[640px] sm:max-h-[88dvh] bg-[#FAF8F3] border-t-[3px] sm:border-[3px] border-[#0A0A0A] sm:shadow-[8px_8px_0px_#D61F26] flex flex-col overflow-hidden`}
          >
            {/* Header */}
            <div className="bg-[#0A0A0A] text-[#FAF8F3] px-4 py-3 flex items-center justify-between gap-3 border-b-[3px] border-[#0A0A0A] shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 bg-[#D61F26] border-2 border-[#FAF8F3] flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4 text-white" />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-sm sm:text-base leading-tight truncate">
                    {isAdmin ? 'Inbox Live Chat' : 'Live Chat Admin'}
                  </div>
                  <div className="font-mono text-[10px] text-[#19C37D] truncate flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#19C37D] animate-pulse shrink-0" />
                    <span className="truncate">
                      {isAdmin
                        ? activeEmail || 'Pilih user untuk membalas'
                        : 'Terhubung ke Admin GalaxyHub'}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup Live Chat"
                className="p-2 border-2 border-white/40 text-white hover:bg-[#D61F26] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mobile Admin Horizontal Thread Bar */}
            {isAdmin && (
              <div className="sm:hidden border-b-2 border-[#0A0A0A] bg-[#ECEAE3] px-3 py-2 flex items-center gap-2 overflow-x-auto shrink-0">
                {threads.length === 0 ? (
                  <span className="font-mono text-[11px] text-[#52504A]">
                    Belum ada pesan user.
                  </span>
                ) : (
                  threads.map((t) => {
                    const active = activeEmail === t.email;
                    return (
                      <button
                        key={t.email}
                        type="button"
                        onClick={() => setActiveEmail(t.email)}
                        className={`px-3 py-1.5 text-xs font-bold border-2 border-[#0A0A0A] whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
                          active ? 'bg-[#0A0A0A] text-white' : 'bg-[#FFFFFF] text-[#0A0A0A]'
                        }`}
                      >
                        <span>{t.name}</span>
                        {t.unreadCount > 0 && (
                          <span className="px-1.5 py-0.5 bg-[#D61F26] text-white font-mono text-[9px]">
                            {t.unreadCount}
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            )}

            {/* Main Body */}
            <div className="flex-1 flex min-h-0 overflow-hidden">
              {/* Desktop Admin Sidebar */}
              {isAdmin && (
                <aside className="hidden sm:block w-[220px] border-r-[3px] border-[#0A0A0A] bg-[#ECEAE3] overflow-y-auto shrink-0">
                  <div className="px-3 py-2.5 border-b-2 border-[#0A0A0A] bg-[#FAF8F3] font-mono text-[10px] font-bold text-[#0A0A0A] uppercase">
                    Daftar Chat ({threads.length})
                  </div>
                  {threads.length === 0 ? (
                    <div className="p-4 text-xs text-[#52504A] font-medium">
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
                          className={`w-full text-left px-3 py-3 border-b border-[#0A0A0A]/20 cursor-pointer transition-colors ${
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
                        </button>
                      );
                    })
                  )}
                </aside>
              )}

              {/* Messages + Composer Column */}
              <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
                {/* Scrollable Message History */}
                <div className="flex-1 min-h-0 overflow-y-auto screentone-light p-3.5 sm:p-4 space-y-3">
                  {loading && messages.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs font-mono font-bold text-[#0A0A0A] gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#D61F26]" />
                      <span>Memuat percakapan...</span>
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-3">
                      <div className="w-14 h-14 bg-[#FFFFFF] border-[3px] border-[#0A0A0A] shadow-[4px_4px_0px_#D61F26] flex items-center justify-center">
                        <UserIcon className="w-7 h-7 text-[#0A0A0A]" />
                      </div>
                      <p className="font-display text-base text-[#0A0A0A]">
                        {isAdmin ? 'Belum Ada Pesan' : 'Mulai Chat dengan Admin'}
                      </p>
                      <p className="text-xs text-[#52504A] max-w-xs leading-relaxed font-medium">
                        {isAdmin
                          ? 'Pilih user di daftar chat untuk mulai membalas.'
                          : 'Tanya bantuan endpoint, request fitur baru, atau laporkan kendala teknis di sini.'}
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
                            className={`max-w-[88%] px-3.5 py-2.5 border-2 border-[#0A0A0A] text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words ${
                              isMine
                                ? 'bg-[#0A0A0A] text-[#FAF8F3] shadow-[4px_4px_0px_#D61F26]'
                                : 'bg-[#FFFFFF] text-[#0A0A0A] shadow-[4px_4px_0px_#0A0A0A]'
                            }`}
                          >
                            <div
                              className={`font-mono text-[10px] font-bold mb-1 uppercase ${
                                isMine ? 'text-[#FF6B6B]' : 'text-[#0F7B53]'
                              }`}
                            >
                              {m.senderRole === 'admin' ? 'ADMIN GALAXYHUB' : m.senderName}
                            </div>
                            {m.text}
                          </div>
                          <span className="font-mono text-[9px] font-bold text-[#52504A] mt-1">
                            {formatClock(m.createdAt)}
                          </span>
                        </div>
                      );
                    })
                  )}
                  <div ref={endRef} />
                </div>

                {/* Quick Chips (User only) */}
                {!isAdmin && (
                  <div className="px-3 py-2 border-t-2 border-[#0A0A0A] bg-[#ECEAE3] flex items-center gap-2 overflow-x-auto shrink-0">
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => handleSend('Halo Admin, mohon bantu cek endpoint yang sedang error.')}
                      className="px-3 py-1 bg-[#FFFFFF] border-2 border-[#0A0A0A] shadow-[2px_2px_0px_#0A0A0A] text-[11px] font-bold text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white whitespace-nowrap cursor-pointer transition-colors shrink-0"
                    >
                      Lapor Endpoint Error
                    </button>
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => handleSend('Halo Admin, saya ingin request fitur / snippet baru.')}
                      className="px-3 py-1 bg-[#FFFFFF] border-2 border-[#0A0A0A] shadow-[2px_2px_0px_#0A0A0A] text-[11px] font-bold text-[#0A0A0A] hover:bg-[#D61F26] hover:text-white whitespace-nowrap cursor-pointer transition-colors shrink-0"
                    >
                      Request Fitur Baru
                    </button>
                  </div>
                )}

                {error && (
                  <div className="px-4 py-2 bg-[#D61F26] text-white text-xs font-bold border-t-2 border-[#0A0A0A] shrink-0">
                    {error}
                  </div>
                )}

                {/* Always-visible Safe-Area Composer */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                  className="p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-[#FFFFFF] border-t-[3px] border-[#0A0A0A] flex items-center gap-2 shrink-0"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={
                      isAdmin
                        ? activeEmail
                          ? 'Ketik balasan untuk user...'
                          : 'Pilih user di atas...'
                        : 'Ketik pesan ke Admin...'
                    }
                    disabled={sending || (isAdmin && !activeEmail)}
                    className="manga-input flex-1 min-w-0 px-3 py-2.5 text-sm font-medium disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim() || (isAdmin && !activeEmail)}
                    aria-label="Kirim pesan"
                    className="manga-btn-crimson px-4 py-2.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {sending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>Kirim</span>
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

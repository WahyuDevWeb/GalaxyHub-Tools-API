import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bot,
  ImagePlus,
  Loader2,
  Power,
  Send,
  User as UserIcon,
  X,
  ZoomIn,
} from 'lucide-react';
import { compressImageFileToDataUrl } from '../utils/imageUpload';
import { AutoDismissAlert } from './AutoDismissAlert';

export interface ChatMessageItem {
  id: string;
  threadEmail: string;
  senderRole: 'admin' | 'user' | 'ai';
  senderEmail: string;
  senderName: string;
  text: string;
  imageUrl?: string;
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
  adminOnline24h?: boolean;
  aiAutoReplyEnabled?: boolean;
  onToggleAdminOnline?: (nextOnline: boolean) => Promise<void>;
  onClose: () => void;
  onChatRead?: () => void;
}

export function LiveChatDrawer({
  open,
  isAdmin,
  currentUserEmail,
  authHeader,
  initialTargetEmail,
  adminOnline24h = true,
  aiAutoReplyEnabled = !adminOnline24h,
  onToggleAdminOnline,
  onClose,
  onChatRead,
}: LiveChatDrawerProps) {
  const [threads, setThreads] = useState<ChatThreadItem[]>([]);
  const [activeEmail, setActiveEmail] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [draft, setDraft] = useState('');
  const [pendingImage, setPendingImage] = useState<string>('');
  const [pendingImageName, setPendingImageName] = useState<string>('');
  const [compressingImg, setCompressingImg] = useState(false);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [togglingOnline, setTogglingOnline] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const onChatReadRef = useRef(onChatRead);
  onChatReadRef.current = onChatRead;

  useEffect(() => {
    if (!open) return;
    if (isAdmin) {
      if (
        initialTargetEmail &&
        initialTargetEmail.toLowerCase() !== currentUserEmail.toLowerCase()
      ) {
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
        const filtered = (data.threads as ChatThreadItem[]).filter(
          (t) => t.email.toLowerCase() !== currentUserEmail.toLowerCase()
        );
        setThreads(filtered);
        setActiveEmail((prev) => {
          if (prev && prev.toLowerCase() !== currentUserEmail.toLowerCase()) return prev;
          return filtered[0]?.email || '';
        });
      }
    } catch {
      // Ignore transient error
    }
  }, [isAdmin, buildHeaders, currentUserEmail]);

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
          onChatReadRef.current?.();
        }
      } catch {
        // Ignore transient error
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [isAdmin, activeEmail, currentUserEmail, buildHeaders]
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

  const handlePickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setCompressingImg(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setPendingImage(dataUrl);
      setPendingImageName(file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses gambar.');
    } finally {
      setCompressingImg(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSend = async (textToSend?: string, askAi = false) => {
    const clean = (textToSend ?? draft).trim();
    const imgToSend = textToSend ? '' : pendingImage;
    if (!clean && !imgToSend) return;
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
          imageUrl: imgToSend || undefined,
          targetEmail: isAdmin ? activeEmail : undefined,
          askAi,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setError(data.error || 'Gagal mengirim pesan.');
        return;
      }
      if (!textToSend) {
        setDraft('');
        setPendingImage('');
        setPendingImageName('');
      }
      const appended: ChatMessageItem[] = [];
      if (data.message) appended.push(data.message as ChatMessageItem);
      if (data.aiReply) appended.push(data.aiReply as ChatMessageItem);
      if (appended.length > 0) {
        setMessages((prev) => [...prev, ...appended]);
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

  const handleToggleOnline = async () => {
    if (!onToggleAdminOnline) return;
    setTogglingOnline(true);
    try {
      await onToggleAdminOnline(!adminOnline24h);
    } finally {
      setTogglingOnline(false);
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

  const activeThread = isAdmin
    ? threads.find((t) => t.email.toLowerCase() === activeEmail.toLowerCase())
    : undefined;
  const chatHeaderTitle = isAdmin
    ? activeThread?.name || activeEmail || 'Inbox Live Chat'
    : 'ADMIN GALAXYHUB';
  const headerInitial = (
    chatHeaderTitle.trim().match(/[A-Za-z0-9]/)?.[0] ||
    chatHeaderTitle.trim().charAt(0) ||
    'G'
  ).toUpperCase();
  const mobileSwitchThreads = isAdmin
    ? activeEmail
      ? threads.filter((t) => t.email.toLowerCase() !== activeEmail.toLowerCase())
      : threads
    : [];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-50 bg-[#0A0A0A]/78 flex items-end sm:items-center justify-end sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Live Chat GalaxyHub"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 440, damping: 36, mass: 0.78 }}
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${
              isAdmin ? 'sm:max-w-2xl' : 'sm:max-w-md'
            } h-[100dvh] sm:h-[640px] sm:max-h-[88dvh] bg-[#FAF8F3] border-t-[3px] sm:border-[3px] border-[#0A0A0A] sm:shadow-[8px_8px_0px_#D61F26] flex flex-col overflow-hidden will-change-transform`}
          >
            {/* Header */}
            <div className="bg-[#0A0A0A] text-[#FAF8F3] px-4 py-3 flex items-center justify-between gap-3 border-b-[3px] border-[#0A0A0A] shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  aria-hidden="true"
                  className="w-8 h-8 bg-[#D61F26] border-2 border-[#FAF8F3] flex items-center justify-center shrink-0 font-display text-sm sm:text-base font-black text-white select-none"
                >
                  {headerInitial}
                </div>
                <div className="min-w-0">
                  <div className="font-display text-sm sm:text-base leading-tight truncate">
                    {chatHeaderTitle}
                  </div>
                  <div
                    className={`font-mono text-[10px] truncate flex items-center gap-1.5 ${
                      adminOnline24h ? 'text-[#19C37D]' : 'text-[#FFD166]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        adminOnline24h ? 'bg-[#19C37D] manga-pulse-dot' : 'bg-[#FFD166]'
                      }`}
                    />
                    <span className="truncate">
                      {isAdmin
                        ? activeEmail ||
                          (adminOnline24h
                            ? 'Admin ON · AI Auto-Reply OFF'
                            : 'Admin OFF · AI Auto-Reply ON')
                        : adminOnline24h
                        ? 'Admin Online 24 Jam · AI OFF · Bisa Kirim Foto'
                        : 'Admin Offline · AI Auto-Reply ON'}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {isAdmin && onToggleAdminOnline && (
                  <button
                    type="button"
                    disabled={togglingOnline}
                    onClick={handleToggleOnline}
                    className={`px-2.5 py-1.5 font-mono text-[10px] font-bold border-2 border-white/50 inline-flex items-center gap-1 cursor-pointer ${
                      adminOnline24h ? 'bg-[#0F7B53] text-white' : 'bg-[#D61F26] text-white'
                    }`}
                    title={
                      adminOnline24h
                        ? 'Admin ON (AI OFF) — klik untuk matikan Admin agar AI ON'
                        : 'Admin OFF (AI ON) — klik untuk aktifkan Admin agar AI OFF'
                    }
                  >
                    <Power className="w-3 h-3" />
                    <span>{adminOnline24h ? 'ON' : 'OFF'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup Live Chat"
                  className="p-2 border-2 border-white/40 text-white hover:bg-[#D61F26] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Mobile Admin Horizontal Thread Bar (only shown when there are other threads to switch to) */}
            {isAdmin && mobileSwitchThreads.length > 0 && (
              <div className="sm:hidden border-b-2 border-[#0A0A0A] bg-[#ECEAE3] px-3 py-2 flex items-center gap-2 overflow-x-auto shrink-0">
                {mobileSwitchThreads.map((t) => (
                  <button
                    key={t.email}
                    type="button"
                    onClick={() => setActiveEmail(t.email)}
                    className="px-3 py-1.5 text-xs font-bold border-2 border-[#0A0A0A] bg-[#FFFFFF] text-[#0A0A0A] whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>{t.name}</span>
                    {t.unreadCount > 0 && (
                      <span className="px-1.5 py-0.5 bg-[#D61F26] text-white font-mono text-[9px]">
                        {t.unreadCount}
                      </span>
                    )}
                  </button>
                ))}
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
                          ? 'Pilih user di daftar chat untuk mulai membalas atau melihat bukti transfer.'
                          : 'Kirim pertanyaan, laporkan kendala, atau unggah foto bukti transfer berhasil langsung di sini.'}
                      </p>
                    </div>
                  ) : (
                    messages.map((m) => {
                      const isAi = m.senderRole === 'ai';
                      const isMine = isAdmin ? m.senderRole === 'admin' : m.senderRole === 'user';
                      return (
                        <motion.div
                          key={m.id}
                          initial={{ opacity: 0, y: 8, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={{ duration: 0.16 }}
                          className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[88%] px-3.5 py-2.5 border-2 border-[#0A0A0A] text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words ${
                              isAi
                                ? 'bg-[#FFF9E6] text-[#0A0A0A] shadow-[4px_4px_0px_#1D9BF0]'
                                : isMine
                                ? 'bg-[#0A0A0A] text-[#FAF8F3] shadow-[4px_4px_0px_#D61F26]'
                                : 'bg-[#FFFFFF] text-[#0A0A0A] shadow-[4px_4px_0px_#0A0A0A]'
                            }`}
                          >
                            <div
                              className={`font-mono text-[10px] font-bold mb-1 uppercase flex items-center gap-1 ${
                                isAi
                                  ? 'text-[#1D9BF0]'
                                  : isMine
                                  ? 'text-[#FF6B6B]'
                                  : 'text-[#0F7B53]'
                              }`}
                            >
                              {isAi && <Bot className="w-3 h-3 shrink-0" />}
                              <span>
                                {isAi
                                  ? 'AI GALAXYHUB (AUTO-REPLY)'
                                  : m.senderRole === 'admin'
                                  ? 'ADMIN GALAXYHUB'
                                  : m.senderName}
                              </span>
                            </div>

                            {m.imageUrl && (
                              <button
                                type="button"
                                onClick={() => setLightboxImg(m.imageUrl || null)}
                                className="group relative block mb-2 border-2 border-[#0A0A0A] overflow-hidden bg-[#FAF8F3] cursor-pointer max-w-[240px]"
                                title="Klik untuk memperbesar gambar"
                              >
                                <img
                                  src={m.imageUrl}
                                  alt="Lampiran chat"
                                  className="max-h-56 w-auto object-cover"
                                />
                                <span className="absolute bottom-1.5 right-1.5 p-1 bg-black/70 text-white opacity-90 group-hover:opacity-100">
                                  <ZoomIn className="w-3.5 h-3.5" />
                                </span>
                              </button>
                            )}

                            {m.text && m.text.replace(/\*\*/g, '')}
                          </div>
                          <span className="font-mono text-[9px] font-bold text-[#52504A] mt-1">
                            {formatClock(m.createdAt)}
                          </span>
                        </motion.div>
                      );
                    })
                  )}
                  <div ref={endRef} />
                </div>

                {/* Quick Chips (User only — includes instant zero-key AI GalaxyHub) */}
                {!isAdmin && (
                  <div className="px-3 py-2 border-t-2 border-[#0A0A0A] bg-[#ECEAE3] flex items-center gap-2 overflow-x-auto shrink-0">
                    {!adminOnline24h && aiAutoReplyEnabled && (
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() =>
                          handleSend(
                            'Halo AI, bagaimana cara menggunakan website GalaxyHub & TopUp Limit?',
                            true
                          )
                        }
                        className="px-3 py-1 bg-[#1D9BF0] border-2 border-[#0A0A0A] shadow-[2px_2px_0px_#0A0A0A] text-[11px] font-bold text-white whitespace-nowrap cursor-pointer inline-flex items-center gap-1 shrink-0"
                      >
                        <Bot className="w-3 h-3" />
                        <span>Tanya AI Web</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => handleSend('Cara TopUp Limit & transfer SeaBank?')}
                      className="px-3 py-1 bg-[#FFFFFF] border-2 border-[#0A0A0A] shadow-[2px_2px_0px_#0A0A0A] text-[11px] font-bold text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white whitespace-nowrap cursor-pointer transition-colors shrink-0"
                    >
                      Info TopUp
                    </button>
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1 bg-[#FFF9E6] border-2 border-[#0A0A0A] shadow-[2px_2px_0px_#0A0A0A] text-[11px] font-bold text-[#0A0A0A] hover:bg-[#D61F26] hover:text-white whitespace-nowrap cursor-pointer transition-colors inline-flex items-center gap-1 shrink-0"
                    >
                      <ImagePlus className="w-3 h-3" />
                      <span>Kirim Bukti Foto</span>
                    </button>
                  </div>
                )}

                <div className={error ? 'px-3 pt-2 bg-[#FAF8F3] shrink-0' : 'shrink-0'}>
                  <AutoDismissAlert
                    show={Boolean(error)}
                    messageKey={error}
                    variant="err"
                    onDismiss={() => setError('')}
                  >
                    {error}
                  </AutoDismissAlert>
                </div>

                {/* Pending Image Preview Bar */}
                <AnimatePresence>
                  {pendingImage && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="px-3 py-2 bg-[#FFF9E6] border-t-2 border-[#0A0A0A] flex items-center justify-between gap-3 shrink-0 overflow-hidden"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={pendingImage}
                          alt="Preview gambar"
                          className="w-11 h-11 object-cover border-2 border-[#0A0A0A] shrink-0 bg-white"
                        />
                        <div className="min-w-0">
                          <div className="font-mono text-[10px] font-bold text-[#0F7B53]">
                            FOTO SIAP DIKIRIM
                          </div>
                          <div className="font-mono text-[10px] text-[#52504A] truncate">
                            {pendingImageName || 'lampiran.jpg'}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingImage('');
                          setPendingImageName('');
                        }}
                        aria-label="Hapus gambar"
                        className="p-1.5 bg-[#D61F26] text-white border-2 border-[#0A0A0A] cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Always-visible Safe-Area Composer with Image Upload */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                  className="p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-[#FFFFFF] border-t-[3px] border-[#0A0A0A] flex items-center gap-2 shrink-0"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePickImage}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={sending || compressingImg || (isAdmin && !activeEmail)}
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="Lampirkan gambar"
                    title="Kirim foto / bukti transfer"
                    className="manga-btn-paper p-2.5 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {compressingImg ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#D61F26]" />
                    ) : (
                      <ImagePlus className="w-4 h-4 text-[#0A0A0A]" />
                    )}
                  </button>
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={
                      pendingImage
                        ? 'Tambahkan keterangan foto (opsional)...'
                        : isAdmin
                        ? activeEmail
                          ? 'Ketik balasan untuk user...'
                          : 'Pilih user di atas...'
                        : 'Ketik pesan atau kirim foto bukti...'
                    }
                    disabled={sending || (isAdmin && !activeEmail)}
                    className="manga-input flex-1 min-w-0 px-3 py-2.5 text-sm font-medium disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={
                      sending ||
                      compressingImg ||
                      (!draft.trim() && !pendingImage) ||
                      (isAdmin && !activeEmail)
                    }
                    aria-label="Kirim pesan"
                    className="manga-btn-crimson px-4 py-2.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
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

          {/* Fullscreen Image Lightbox */}
          <AnimatePresence>
            {lightboxImg && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxImg(null);
                }}
                className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="relative max-w-2xl max-h-[88vh] bg-[#FAF8F3] border-[3px] border-[#0A0A0A] shadow-[8px_8px_0px_#D61F26] p-2"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxImg(null)}
                    aria-label="Tutup gambar"
                    className="absolute -top-3 -right-3 w-9 h-9 bg-[#D61F26] text-white border-2 border-[#0A0A0A] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <img
                    src={lightboxImg}
                    alt="Gambar diperbesar"
                    className="max-h-[82vh] w-auto object-contain border border-[#0A0A0A]"
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

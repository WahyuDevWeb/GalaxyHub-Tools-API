import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  RefreshCw,
  Save,
  Server,
  X,
} from 'lucide-react';
import { DEVELOPER } from '../data/developer';

interface ApiKeyManagerModalProps {
  open: boolean;
  apiKey: string;
  nexaApiKey: string;
  authHeader: string;
  onClose: () => void;
  onRegenerateKey: () => Promise<void>;
  onSaveNexaKey: (key: string) => Promise<void>;
}

export function ApiKeyManagerModal({
  open,
  apiKey,
  nexaApiKey,
  authHeader,
  onClose,
  onRegenerateKey,
  onSaveNexaKey,
}: ApiKeyManagerModalProps) {
  const [draftKey, setDraftKey] = useState(nexaApiKey);
  const [activeTab, setActiveTab] = useState<'server' | 'bot'>('server');
  const [copiedGlx, setCopiedGlx] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    if (open) {
      setDraftKey(nexaApiKey);
      setFeedback(null);
      setActiveTab('server');
    }
  }, [open, nexaApiKey]);

  const handleCopyGlx = () => {
    navigator.clipboard?.writeText(apiKey).catch(() => {});
    setCopiedGlx(true);
    setFeedback({ ok: true, msg: 'API Key Bot (glx_) disalin ke clipboard.' });
    window.setTimeout(() => setCopiedGlx(false), 1600);
  };

  const handleRotate = async () => {
    setRotating(true);
    setFeedback(null);
    try {
      await onRegenerateKey();
      setFeedback({ ok: true, msg: 'API Key Bot baru berhasil dibuat. Key lama otomatis nonaktif.' });
    } catch {
      setFeedback({ ok: false, msg: 'Gagal membuat ulang API Key Bot.' });
    } finally {
      setRotating(false);
    }
  };

  const handleSaveKey = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      await onSaveNexaKey(draftKey.trim());
      setFeedback({
        ok: true,
        msg: draftKey.trim()
          ? 'API Key Endpoint berhasil disimpan & siap dipakai untuk Cek Semua Endpoint!'
          : 'API Key Endpoint telah dikosongkan.',
      });
    } catch (err) {
      setFeedback({
        ok: false,
        msg: err instanceof Error ? err.message : 'Gagal menyimpan API Key Endpoint.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTestKey = async () => {
    if (!draftKey.trim()) {
      setFeedback({
        ok: false,
        msg: 'Tempel API Key dari tombol Create API Key terlebih dahulu sebelum Tes Koneksi.',
      });
      return;
    }
    setTesting(true);
    setFeedback(null);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'GalaxyHub',
      };
      if (authHeader) headers.Authorization = authHeader;
      const resp = await fetch('/api/nexa/test-key', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({ nexaApiKey: draftKey.trim() }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        setFeedback({ ok: false, msg: data.error || 'Tes koneksi API Key gagal. Pastikan key benar & aktif.' });
      } else {
        setFeedback({
          ok: true,
          msg: data.message || `API Key aktif & siap digunakan! (${data.latencyMs ?? 0}ms)`,
        });
      }
    } catch {
      setFeedback({ ok: false, msg: 'Koneksi ke server pengujian gagal. Coba beberapa detik lagi.' });
    } finally {
      setTesting(false);
    }
  };

  const hasSavedServerKey = Boolean(nexaApiKey && nexaApiKey.trim().length > 0);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 bg-[#0A0A0A]/80 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[540px] max-h-[90vh] flex flex-col bg-[#FAF8F3] border-[3px] border-[#0A0A0A] shadow-[8px_8px_0px_#0A0A0A] overflow-hidden"
          >
            {/* Header */}
            <div className="bg-[#0A0A0A] text-[#FAF8F3] px-5 py-3.5 flex items-center justify-between gap-3 border-b-[3px] border-[#0A0A0A] shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 bg-[#D61F26] border-2 border-white/30 flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4 text-white" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-lg leading-none truncate">
                    Kelola 2 API Key Anda
                  </h2>
                  <p className="font-mono text-[10px] text-[#DCDAD2] mt-1 truncate">
                    Dua fungsi berbeda — jangan tertukar
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup"
                className="p-1.5 border border-white/30 hover:bg-[#D61F26] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* TOP Feedback Banner (always visible right under header, NOT at the bottom!) */}
            <AnimatePresence mode="wait">
              {feedback && (
                <motion.div
                  key={feedback.msg}
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className={`px-4 py-3 border-b-2 border-[#0A0A0A] flex items-start gap-2.5 text-xs font-bold leading-snug shrink-0 ${
                    feedback.ok ? 'bg-[#0F7B53] text-white' : 'bg-[#D61F26] text-white'
                  }`}
                >
                  {feedback.ok ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span className="flex-1">{feedback.msg}</span>
                  <button
                    type="button"
                    onClick={() => setFeedback(null)}
                    aria-label="Tutup notifikasi"
                    className="opacity-80 hover:opacity-100 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Clear 2-Tab Switcher separating both API Keys */}
            <div className="grid grid-cols-2 border-b-2 border-[#0A0A0A] bg-[#F2EFE8] shrink-0">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('server');
                  setFeedback(null);
                }}
                className={`py-3 px-3 text-xs font-bold flex items-center justify-center gap-2 border-r border-[#0A0A0A] transition-colors cursor-pointer ${
                  activeTab === 'server'
                    ? 'bg-[#FFFFFF] text-[#0A0A0A] shadow-[inset_0_-3px_0_#D61F26]'
                    : 'text-[#52504A] hover:text-[#0A0A0A]'
                }`}
              >
                <Server className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">1. Key Endpoint</span>
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    hasSavedServerKey ? 'bg-[#0F7B53]' : 'bg-[#D61F26]'
                  }`}
                />
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('bot');
                  setFeedback(null);
                }}
                className={`py-3 px-3 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  activeTab === 'bot'
                    ? 'bg-[#FFFFFF] text-[#0A0A0A] shadow-[inset_0_-3px_0_#0A0A0A]'
                    : 'text-[#52504A] hover:text-[#0A0A0A]'
                }`}
              >
                <Bot className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">2. Key Bot (glx_)</span>
              </button>
            </div>

            {/* Body */}
            <div className="p-5 overflow-y-auto screentone-light">
              {activeTab === 'server' ? (
                <div className="space-y-4">
                  {/* Status + External Create Key Button */}
                  <div className="bg-[#FFFFFF] border-2 border-[#0A0A0A] p-4 shadow-[4px_4px_0px_#0A0A0A] space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 bg-[#0A0A0A] text-white">
                            KUNCI UTAMA
                          </span>
                          <span
                            className={`font-mono text-[10px] font-bold px-1.5 py-0.5 border border-[#0A0A0A] ${
                              hasSavedServerKey
                                ? 'bg-[#0F7B53] text-white'
                                : 'bg-[#ECEAE3] text-[#D61F26]'
                            }`}
                          >
                            {hasSavedServerKey ? 'TERPASANG' : 'BELUM DISET'}
                          </span>
                        </div>
                        <h3 className="font-display text-base text-[#0A0A0A]">
                          API Key Server Endpoint
                        </h3>
                        <p className="text-xs text-[#52504A] leading-relaxed">
                          Dipakai untuk menjalankan endpoint bertanda <strong>Butuh API Key</strong> serta verifikasi <strong>Cek Semua Endpoint</strong> (tanpa memakan kuota).
                        </p>
                      </div>
                    </div>

                    <a
                      href={DEVELOPER.nexaDashboardUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="manga-btn-crimson w-full py-2.5 px-4 text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>Create API Key (Buat Kunci Baru)</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  </div>

                  {/* Paste + Save + Test Card */}
                  <div className="bg-[#FFFFFF] border-2 border-[#0A0A0A] p-4 shadow-[4px_4px_0px_#0A0A0A] space-y-3">
                    <div className="space-y-1.5">
                      <label htmlFor="hub-api-key-input" className="block text-xs font-bold text-[#0A0A0A]">
                        Tempel API Key dari halaman Create API Key
                      </label>
                      <input
                        id="hub-api-key-input"
                        type="text"
                        value={draftKey}
                        onChange={(e) => setDraftKey(e.target.value)}
                        placeholder="Tempel kunci API Anda di sini..."
                        className="manga-input w-full px-3.5 py-2.5 font-mono text-xs sm:text-sm"
                        autoComplete="off"
                        spellCheck={false}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleSaveKey}
                        className="manga-btn-ink py-2.5 px-3 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        {saving ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        <span>Simpan Key</span>
                      </button>
                      <button
                        type="button"
                        disabled={testing}
                        onClick={handleTestKey}
                        className="manga-btn-paper py-2.5 px-3 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        {testing ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        <span>Tes Koneksi</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-[#FFFFFF] border-2 border-[#0A0A0A] p-4 shadow-[4px_4px_0px_#0A0A0A] space-y-3.5">
                  <div className="space-y-1">
                    <span className="inline-block font-mono text-[10px] font-bold px-1.5 py-0.5 bg-[#0A0A0A] text-white">
                      KHUSUS BOT
                    </span>
                    <h3 className="font-display text-base text-[#0A0A0A]">
                      API Key Bot Pribadi GalaxyHub
                    </h3>
                    <p className="text-xs text-[#52504A] leading-relaxed">
                      Ini <strong>bukan</strong> key dari Create API Key. Gunakan key <code className="font-mono font-bold text-[#0A0A0A]">glx_...</code> ini pada skrip Bot WhatsApp / Telegram Anda agar bot terhubung ke akun GalaxyHub milik Anda.
                    </p>
                  </div>

                  <div className="p-3 bg-[#FAF8F3] border-2 border-[#0A0A0A] font-mono text-xs font-bold break-all select-all">
                    {apiKey}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleCopyGlx}
                      className="manga-btn-ink py-2.5 px-3 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedGlx ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedGlx ? 'Disalin' : 'Salin Key Bot'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={rotating}
                      onClick={handleRotate}
                      className="manga-btn-paper py-2.5 px-3 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${rotating ? 'animate-spin' : ''}`} />
                      <span>Rotasi Key Bot</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

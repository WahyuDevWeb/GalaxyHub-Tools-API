import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  RefreshCw,
  Save,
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
  useEffect(() => {
    if (open) setDraftKey(nexaApiKey);
  }, [open, nexaApiKey]);
  const [copiedGlx, setCopiedGlx] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const handleCopyGlx = () => {
    navigator.clipboard?.writeText(apiKey).catch(() => {});
    setCopiedGlx(true);
    window.setTimeout(() => setCopiedGlx(false), 1600);
  };

  const handleRotate = async () => {
    setRotating(true);
    setFeedback(null);
    try {
      await onRegenerateKey();
      setFeedback({ ok: true, msg: 'API Key bot baru berhasil dibuat.' });
    } catch {
      setFeedback({ ok: false, msg: 'Gagal membuat ulang API Key.' });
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
          ? 'API Key berhasil disimpan ke akun Anda!'
          : 'API Key telah dikosongkan.',
      });
    } catch (err) {
      setFeedback({
        ok: false,
        msg: err instanceof Error ? err.message : 'Gagal menyimpan API Key.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTestKey = async () => {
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
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setFeedback({ ok: false, msg: data.error || 'Tes koneksi API Key gagal.' });
      } else {
        setFeedback({
          ok: true,
          msg: `API Key aktif & siap digunakan! (${data.latencyMs ?? 0}ms)`,
        });
      }
    } catch {
      setFeedback({ ok: false, msg: 'Gagal menghubungi server pengujian.' });
    } finally {
      setTesting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 bg-[#0A0A0A]/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto manga-panel screentone-light"
          >
            {/* Header */}
            <div className="bg-[#0A0A0A] text-[#FAF8F3] px-5 sm:px-6 py-4 flex items-center justify-between gap-4 border-b-[3px] border-[#0A0A0A]">
              <div className="flex items-center gap-2.5 min-w-0">
                <KeyRound className="w-5 h-5 text-[#FF6B6B] shrink-0" />
                <h2 className="font-display text-lg sm:text-xl truncate">
                  Create API Key
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup"
                className="p-1.5 border border-white/30 hover:bg-[#D61F26] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              {/* Section 1: Create & Connect Key */}
              <div className="bg-[#FFFFFF] border-2 border-[#0A0A0A] p-4 sm:p-5 space-y-3 shadow-[4px_4px_0px_#0A0A0A]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="font-mono text-[11px] font-bold text-[#D61F26]">
                      KUNCI API UTAMA
                    </div>
                    <h3 className="font-display text-base text-[#0A0A0A]">
                      Aktifkan Semua Endpoint Premium
                    </h3>
                  </div>
                  <a
                    href={DEVELOPER.nexaDashboardUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="manga-btn-crimson px-4 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <span>Create API Key</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                <p className="text-xs text-[#52504A] leading-relaxed">
                  Klik tombol <strong>Create API Key</strong> di atas untuk membuat kunci baru, lalu tempel dan simpan di bawah ini agar seluruh endpoint bertanda <em>Butuh API Key</em> otomatis aktif.
                </p>

                <div className="space-y-1.5">
                  <label htmlFor="hub-api-key-input" className="block text-xs font-bold text-[#0A0A0A]">
                    Tempel API Key Anda
                  </label>
                  <input
                    id="hub-api-key-input"
                    type="text"
                    value={draftKey}
                    onChange={(e) => setDraftKey(e.target.value)}
                    placeholder="Tempel kunci API Anda di sini..."
                    className="manga-input w-full px-3.5 py-2.5 font-mono text-xs sm:text-sm"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveKey}
                    className="manga-btn-ink px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    <span>Simpan API Key</span>
                  </button>
                  <button
                    type="button"
                    disabled={testing}
                    onClick={handleTestKey}
                    className="manga-btn-paper px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span>Tes Koneksi</span>
                  </button>
                </div>
              </div>

              {/* Section 2: Personal Bot API Key */}
              <div className="bg-[#FFFFFF] border-2 border-[#0A0A0A] p-4 sm:p-5 space-y-3 shadow-[4px_4px_0px_#0A0A0A]">
                <div>
                  <div className="font-mono text-[11px] font-bold text-[#52504A]">
                    API KEY BOT PRIBADI (GALAXYHUB)
                  </div>
                  <h3 className="font-display text-base text-[#0A0A0A]">
                    Key untuk Bot WhatsApp / Telegram
                  </h3>
                </div>
                <div className="p-3 bg-[#FAF8F3] border-2 border-[#0A0A0A] font-mono text-xs sm:text-sm font-bold break-all">
                  {apiKey}
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleCopyGlx}
                    className="manga-btn-ink px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedGlx ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedGlx ? 'Disalin' : 'Salin Key'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={rotating}
                    onClick={handleRotate}
                    className="manga-btn-paper px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${rotating ? 'animate-spin' : ''}`} />
                    <span>Buat Ulang Key</span>
                  </button>
                </div>
              </div>

              {feedback && (
                <div
                  className={`border-2 border-[#0A0A0A] px-4 py-3 text-xs font-bold ${
                    feedback.ok ? 'bg-[#0F7B53] text-white' : 'bg-[#D61F26] text-white'
                  }`}
                >
                  {feedback.msg}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

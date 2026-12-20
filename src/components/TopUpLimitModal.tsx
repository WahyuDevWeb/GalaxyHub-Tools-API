import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, Coins, Loader2, MessageSquare, Send, X } from 'lucide-react';

interface TopUpLimitModalProps {
  open: boolean;
  limitBalance: number;
  totalLimitUsed: number;
  isAdmin?: boolean;
  authHeader: string;
  onClose: () => void;
  onSubmitted: () => void;
  onOpenChat: () => void;
}

const PRESET_PACKAGES = [100, 500, 1000, 5000];

export function TopUpLimitModal({
  open,
  limitBalance,
  totalLimitUsed,
  isAdmin,
  authHeader,
  onClose,
  onSubmitted,
  onOpenChat,
}: TopUpLimitModalProps) {
  const [selectedAmount, setSelectedAmount] = useState<number>(500);
  const [customAmount, setCustomAmount] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const effectiveAmount = customAmount.trim()
    ? Math.max(10, Math.min(100000, Number(customAmount) || 0))
    : selectedAmount;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (!effectiveAmount || effectiveAmount < 10) {
      setError('Minimal permintaan TopUp adalah 10 limit.');
      return;
    }

    setLoading(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'GalaxyHub',
      };
      if (authHeader) headers.Authorization = authHeader;

      const resp = await fetch('/api/limits/request-topup', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({ amount: effectiveAmount, note: note.trim() }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setError(data.error || 'Gagal mengirim permintaan TopUp Limit.');
        return;
      }
      setSuccessMsg(
        `Permintaan TopUp +${effectiveAmount.toLocaleString('id-ID')} Limit berhasil dikirim ke Admin!`
      );
      setNote('');
      setCustomAmount('');
      onSubmitted();
    } catch {
      setError('Koneksi gagal. Silakan coba lagi.');
    } finally {
      setLoading(false);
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
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg manga-panel bg-[#FAF8F3] overflow-hidden"
          >
            <div className="bg-[#0A0A0A] text-[#FAF8F3] px-5 py-4 flex items-center justify-between gap-3 border-b-[3px] border-[#0A0A0A]">
              <div className="flex items-center gap-2.5">
                <Coins className="w-5 h-5 text-[#19C37D]" />
                <div>
                  <h2 className="font-display text-lg leading-tight">TopUp Limit Akun</h2>
                  <p className="font-mono text-[11px] text-[#DCDAD2]">
                    Request langsung masuk ke Admin &amp; Live Chat
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup modal TopUp"
                className="p-1.5 border border-white/40 text-white hover:bg-[#D61F26] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto">
              {/* Current Balance Strip */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-[#FFFFFF] border-2 border-[#0A0A0A] p-3.5 shadow-[3px_3px_0px_#0A0A0A]">
                  <div className="font-mono text-[10px] font-bold text-[#52504A] uppercase">
                    Sisa Limit
                  </div>
                  <div className="font-mono text-2xl font-bold text-[#0F7B53] tabular-nums mt-0.5">
                    {isAdmin ? '∞' : limitBalance.toLocaleString('id-ID')}
                  </div>
                </div>
                <div className="bg-[#FFFFFF] border-2 border-[#0A0A0A] p-3.5 shadow-[3px_3px_0px_#0A0A0A]">
                  <div className="font-mono text-[10px] font-bold text-[#52504A] uppercase">
                    Total Terpakai
                  </div>
                  <div className="font-mono text-2xl font-bold text-[#0A0A0A] tabular-nums mt-0.5">
                    {totalLimitUsed.toLocaleString('id-ID')}
                  </div>
                </div>
              </div>

              {error && (
                <div className="border-2 border-[#0A0A0A] bg-[#D61F26] text-white px-4 py-2.5 text-xs font-bold">
                  {error}
                </div>
              )}

              {successMsg ? (
                <div className="bg-[#FFFFFF] border-[3px] border-[#0A0A0A] p-5 shadow-[4px_4px_0px_#0F7B53] space-y-4">
                  <div className="flex items-start gap-2.5 text-[#0F7B53]">
                    <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div className="font-display text-base text-[#0A0A0A]">Request Terkirim!</div>
                      <p className="text-xs text-[#35332E] leading-relaxed font-medium">
                        {successMsg} Pantau balasan Admin lewat Live Chat atau Notifikasi.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenChat();
                      }}
                      className="manga-btn-ink px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Buka Live Chat</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSuccessMsg('')}
                      className="manga-btn-paper px-4 py-2 text-xs cursor-pointer"
                    >
                      Kirim Lagi
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <div className="font-mono text-[11px] font-bold text-[#0A0A0A]">
                      PILIH PAKET LIMIT
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {PRESET_PACKAGES.map((pkg) => {
                        const active = !customAmount.trim() && selectedAmount === pkg;
                        return (
                          <button
                            key={pkg}
                            type="button"
                            onClick={() => {
                              setCustomAmount('');
                              setSelectedAmount(pkg);
                            }}
                            className={`py-2.5 px-2 font-mono text-xs font-bold border-2 border-[#0A0A0A] cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#D61F26] text-white shadow-[2px_2px_0px_#0A0A0A]'
                                : 'bg-[#FFFFFF] text-[#0A0A0A] hover:bg-[#ECEAE3]'
                            }`}
                          >
                            +{pkg.toLocaleString('id-ID')}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="custom-topup"
                      className="font-mono text-[11px] font-bold text-[#0A0A0A] block"
                    >
                      JUMLAH KUSTOM (OPSIONAL)
                    </label>
                    <input
                      id="custom-topup"
                      type="number"
                      min={10}
                      max={100000}
                      value={customAmount}
                      onChange={(e) => setCustomAmount(e.target.value)}
                      placeholder="Contoh: 2500"
                      className="manga-input w-full px-3.5 py-2 text-sm font-mono font-bold"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="topup-note"
                      className="font-mono text-[11px] font-bold text-[#0A0A0A] block"
                    >
                      CATATAN / KONFIRMASI PEMBAYARAN
                    </label>
                    <textarea
                      id="topup-note"
                      rows={3}
                      maxLength={300}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Contoh: Sudah transfer via DANA / ingin tanya harga paket."
                      className="manga-input w-full px-3.5 py-2 text-sm font-medium resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full manga-btn-crimson py-3 text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {loading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>
                      {loading
                        ? 'Mengirim Request...'
                        : `Request TopUp +${effectiveAmount.toLocaleString('id-ID')} Limit`}
                    </span>
                  </button>
                </form>
              )}

              <p className="font-mono text-[10px] text-[#52504A] leading-relaxed">
                * Setiap panggilan tool berhasil mengurangi <strong>1 limit</strong>. Pengecekan status <strong>Cek Semua Endpoint</strong> gratis (0 limit).
              </p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

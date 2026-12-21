import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  CreditCard,
  Loader2,
  QrCode,
  Send,
  ShieldAlert,
  Sparkles,
  Wrench,
  XCircle,
} from 'lucide-react';
import { PAYMENT_METHODS, TOPUP_PACKAGES, type TopUpPackage } from '../data/topupPackages';
import { DEVELOPER } from '../data/developer';

export interface TopUpOrderItem {
  id: string;
  email: string;
  name: string;
  packageId: 'plus' | 'pro' | 'max';
  packageName: string;
  limitAmount: number;
  priceIdr: number;
  paymentMethod: 'seabank';
  senderName: string;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  processedAt?: string;
}

interface TopUpViewProps {
  authHeader: string;
  isAdmin: boolean;
  limitBalance: number;
  totalLimitUsed: number;
  onOpenChat: () => void;
  onOpenAbout: () => void;
}

export function TopUpView({
  authHeader,
  isAdmin,
  limitBalance,
  totalLimitUsed,
  onOpenChat,
  onOpenAbout,
}: TopUpViewProps) {
  const [selectedPkg, setSelectedPkg] = useState<TopUpPackage>(TOPUP_PACKAGES[1]);
  const [paymentTab, setPaymentTab] = useState<'seabank' | 'qris'>('seabank');
  const [senderName, setSenderName] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedRek, setCopiedRek] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [orders, setOrders] = useState<TopUpOrderItem[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);

  const buildHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { 'X-Requested-With': 'GalaxyHub' };
    if (authHeader) h.Authorization = authHeader;
    return h;
  }, [authHeader]);

  const loadOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const resp = await fetch('/api/topup/orders', {
        credentials: 'same-origin',
        headers: buildHeaders(),
      });
      if (!resp.ok) return;
      const data = await resp.json();
      if (Array.isArray(data.orders)) {
        setOrders(data.orders as TopUpOrderItem[]);
      }
    } catch {
      // Ignore transient network error
    } finally {
      setLoadingOrders(false);
    }
  }, [buildHeaders]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleCopyRek = () => {
    navigator.clipboard?.writeText(PAYMENT_METHODS.seabank.accountNumber).catch(() => {});
    setCopiedRek(true);
    window.setTimeout(() => setCopiedRek(false), 1800);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    if (!senderName.trim()) {
      setBanner({ type: 'err', text: 'Masukkan nama pemilik rekening pengirim terlebih dahulu.' });
      return;
    }
    setSubmitting(true);
    try {
      const resp = await fetch('/api/topup/orders', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          ...buildHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          packageId: selectedPkg.id,
          senderName: senderName.trim(),
          note: note.trim(),
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        setBanner({ type: 'err', text: data.error || 'Gagal mengirim konfirmasi TopUp.' });
        return;
      }
      setBanner({
        type: 'ok',
        text: `Konfirmasi ${selectedPkg.name} (${selectedPkg.priceLabel}) berhasil dikirim! Admin akan memverifikasi transfer SeaBank Anda dan menambahkan +${selectedPkg.limitAmount.toLocaleString('id-ID')} Limit.`,
      });
      setSenderName('');
      setNote('');
      loadOrders();
    } catch {
      setBanner({ type: 'err', text: 'Gagal terhubung ke server.' });
    } finally {
      setSubmitting(false);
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
    <div className="space-y-9">
      {/* Bold Manga Hero Header */}
      <section className="border-[3px] border-[#0A0A0A] shadow-[8px_8px_0px_#0A0A0A] bg-[#FFFFFF] overflow-hidden">
        <div className="p-6 sm:p-8 screentone-light bg-[#FAF8F3] grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-2.5">
            <div className="inline-flex items-center gap-2">
              <span className="manga-stamp px-2.5 py-0.5 text-[10px]">TOPUP LIMIT</span>
              <span className="font-mono text-[11px] font-bold text-[#0A0A0A]">
                1 JALUR API KEY ADMIN
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl text-[#0A0A0A] leading-[1.08]">
              Isi Ulang Limit Request API
            </h1>
            <p className="text-xs sm:text-sm text-[#35332E] leading-relaxed font-medium max-w-2xl">
              Semua endpoint memakai 1 jalur API Key NexaDev milik Admin secara otomatis—Anda cukup isi ulang Limit di sini. Setiap 1x eksekusi endpoint berhasil mengurangi 1 Limit.
            </p>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            <div className="bg-[#0A0A0A] text-[#FAF8F3] border-[3px] border-[#0A0A0A] shadow-[4px_4px_0px_#D61F26] p-4 space-y-1">
              <div className="font-mono text-[10px] font-bold text-[#FF6B6B] flex items-center gap-1">
                <Coins className="w-3.5 h-3.5" />
                <span>SISA LIMIT</span>
              </div>
              <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-white">
                {isAdmin ? '∞' : limitBalance.toLocaleString('id-ID')}
              </div>
              <div className="font-mono text-[10px] text-[#DCDAD2]">
                {isAdmin ? 'Owner Unlimited' : 'Siap Dipakai'}
              </div>
            </div>

            <div className="bg-[#FFFFFF] text-[#0A0A0A] border-[3px] border-[#0A0A0A] shadow-[4px_4px_0px_#0A0A0A] p-4 space-y-1">
              <div className="font-mono text-[10px] font-bold text-[#52504A]">
                LIMIT TERPAKAI
              </div>
              <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#0A0A0A]">
                {totalLimitUsed.toLocaleString('id-ID')}
              </div>
              <div className="font-mono text-[10px] text-[#0F7B53] font-bold">
                1 Req = 1 Limit
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Manga Pricing Cards: Plus, Pro, Max */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4 border-b-[3px] border-[#0A0A0A] pb-3">
          <h2 className="font-display text-2xl text-[#0A0A0A]">1. Pilih Paket Limit</h2>
          <span className="font-mono text-xs font-bold text-[#D61F26]">RESMI &amp; AMAN</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {TOPUP_PACKAGES.map((pkg, idx) => {
            const active = selectedPkg.id === pkg.id;
            return (
              <button
                key={pkg.id}
                type="button"
                onClick={() => setSelectedPkg(pkg)}
                className={`text-left border-[3px] border-[#0A0A0A] p-6 flex flex-col justify-between gap-5 transition-all cursor-pointer relative ${
                  active
                    ? 'bg-[#0A0A0A] text-[#FAF8F3] shadow-[8px_8px_0px_#D61F26] -translate-y-0.5'
                    : pkg.highlight
                    ? 'bg-[#FFF9E6] text-[#0A0A0A] shadow-[6px_6px_0px_#0A0A0A] hover:bg-[#FFF3CC]'
                    : 'bg-[#FFFFFF] text-[#0A0A0A] shadow-[6px_6px_0px_#0A0A0A] hover:bg-[#FAF8F3]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-[10px] font-bold px-2.5 py-0.5 border-2 border-[#0A0A0A] ${
                        active
                          ? 'bg-[#D61F26] text-white'
                          : pkg.highlight
                          ? 'bg-[#D61F26] text-white'
                          : 'bg-[#FAF8F3] text-[#0A0A0A]'
                      }`}
                    >
                      VOL.0{idx + 1} · {pkg.tag}
                    </span>
                    {active && <CheckCircle2 className="w-5 h-5 text-[#19C37D] shrink-0" />}
                  </div>

                  <div>
                    <div className="font-display text-2xl leading-tight">{pkg.name}</div>
                    <div
                      className={`font-mono text-xs font-bold mt-1 ${
                        active ? 'text-[#FF6B6B]' : 'text-[#D61F26]'
                      }`}
                    >
                      +{pkg.limitAmount.toLocaleString('id-ID')} LIMIT
                    </div>
                  </div>

                  <div className="pt-2 border-t-2 border-current/20">
                    <div className="font-mono text-3xl font-bold tabular-nums">
                      {pkg.priceLabel}
                    </div>
                  </div>

                  <ul className="space-y-1.5 text-xs pt-1">
                    {pkg.perks.map((perk) => (
                      <li key={perk} className="flex items-start gap-2 leading-snug">
                        <Sparkles
                          className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                            active ? 'text-[#19C37D]' : 'text-[#D61F26]'
                          }`}
                        />
                        <span className={active ? 'text-[#DCDAD2]' : 'text-[#35332E]'}>{perk}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div
                  className={`w-full text-center py-2.5 font-display text-xs border-2 border-[#0A0A0A] ${
                    active
                      ? 'bg-[#D61F26] text-white'
                      : 'bg-[#FAF8F3] text-[#0A0A0A]'
                  }`}
                >
                  {active ? 'PAKET DIPILIH' : 'PILIH PAKET INI'}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2 Payment Methods: Manual SeaBank & QRIS Maintenance */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4 border-b-[3px] border-[#0A0A0A] pb-3">
          <h2 className="font-display text-2xl text-[#0A0A0A]">2. Metode Pembayaran</h2>
          <span className="font-mono text-xs font-bold text-[#0F7B53]">
            {selectedPkg.name} · {selectedPkg.priceLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setPaymentTab('seabank')}
            className={`p-4 border-[3px] border-[#0A0A0A] flex items-center justify-between gap-3 text-left cursor-pointer transition-all ${
              paymentTab === 'seabank'
                ? 'bg-[#0A0A0A] text-[#FAF8F3] shadow-[6px_6px_0px_#D61F26]'
                : 'bg-[#FFFFFF] text-[#0A0A0A] shadow-[4px_4px_0px_#0A0A0A] hover:bg-[#FAF8F3]'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 bg-[#FF6A00] text-white border-2 border-[#0A0A0A] flex items-center justify-center shrink-0">
                <CreditCard className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-base leading-tight">Manual SeaBank</div>
                <div className={`font-mono text-[11px] truncate ${paymentTab === 'seabank' ? 'text-[#19C37D]' : 'text-[#0F7B53] font-bold'}`}>
                  AKTIF · Verifikasi Admin
                </div>
              </div>
            </div>
            <span className="px-2 py-0.5 bg-[#0F7B53] text-white font-mono text-[10px] font-bold border border-[#0A0A0A] shrink-0">
              READY
            </span>
          </button>

          <button
            type="button"
            onClick={() => setPaymentTab('qris')}
            className={`p-4 border-[3px] border-[#0A0A0A] flex items-center justify-between gap-3 text-left cursor-pointer transition-all ${
              paymentTab === 'qris'
                ? 'bg-[#0A0A0A] text-[#FAF8F3] shadow-[6px_6px_0px_#D61F26]'
                : 'bg-[#ECEAE3] text-[#0A0A0A] shadow-[4px_4px_0px_#0A0A0A] hover:bg-[#FAF8F3]'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 bg-[#D61F26] text-white border-2 border-[#0A0A0A] flex items-center justify-center shrink-0">
                <QrCode className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-base leading-tight">Otomatis QRIS 24 Jam</div>
                <div className={`font-mono text-[11px] truncate ${paymentTab === 'qris' ? 'text-[#FF6B6B]' : 'text-[#D61F26] font-bold'}`}>
                  Akses Maintenance
                </div>
              </div>
            </div>
            <span className="px-2 py-0.5 bg-[#D61F26] text-white font-mono text-[10px] font-bold border border-[#0A0A0A] shrink-0">
              MT
            </span>
          </button>
        </div>

        {banner && (
          <div
            role="alert"
            className={`border-[3px] border-[#0A0A0A] shadow-[4px_4px_0px_#0A0A0A] px-4 py-3 text-xs sm:text-sm font-bold flex items-start gap-2.5 ${
              banner.type === 'ok' ? 'bg-[#0F7B53] text-white' : 'bg-[#D61F26] text-white'
            }`}
          >
            {banner.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{banner.text}</span>
          </div>
        )}

        {paymentTab === 'seabank' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* SeaBank Transfer Ticket Card */}
            <div className="lg:col-span-5 manga-panel-ink p-6 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold text-[#FF6B6B]">
                  REKENING RESMI SEABANK
                </span>
                <span className="px-2 py-0.5 bg-[#0F7B53] text-white font-mono text-[10px] font-bold">
                  MANUAL
                </span>
              </div>

              <div className="bg-[#FAF8F3] text-[#0A0A0A] border-[3px] border-[#0A0A0A] shadow-[4px_4px_0px_#D61F26] p-4 space-y-3">
                <div>
                  <div className="font-mono text-[10px] font-bold text-[#52504A]">BANK TUJUAN</div>
                  <div className="font-display text-xl">{PAYMENT_METHODS.seabank.bankName}</div>
                </div>

                <div>
                  <div className="font-mono text-[10px] font-bold text-[#52504A]">NOMOR REKENING</div>
                  <div className="flex items-center justify-between gap-2 mt-1">
                    <code className="font-mono text-xl sm:text-2xl font-bold tracking-wider text-[#0A0A0A]">
                      {PAYMENT_METHODS.seabank.accountNumber}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopyRek}
                      className="manga-btn-ink px-3 py-1.5 text-[11px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {copiedRek ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedRek ? 'Disalin' : 'Salin'}</span>
                    </button>
                  </div>
                </div>

                <div className="pt-2 border-t-2 border-dashed border-[#0A0A0A]/30">
                  <div className="font-mono text-[10px] font-bold text-[#52504A]">NAMA REKENING</div>
                  <div className="font-display text-lg text-[#0A0A0A]">
                    {PAYMENT_METHODS.seabank.accountHolder}
                  </div>
                </div>
              </div>

              <div className="bg-white/10 border border-white/25 p-3.5 space-y-1 font-mono text-xs">
                <div className="flex justify-between">
                  <span className="text-[#DCDAD2]">Paket:</span>
                  <span className="font-bold text-white">{selectedPkg.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#DCDAD2]">Bonus Limit:</span>
                  <span className="font-bold text-[#19C37D]">
                    +{selectedPkg.limitAmount.toLocaleString('id-ID')} Limit
                  </span>
                </div>
                <div className="flex justify-between border-t border-white/20 pt-1.5 mt-1.5">
                  <span className="text-[#DCDAD2]">Total Transfer:</span>
                  <span className="font-bold text-base text-[#FF6B6B]">{selectedPkg.priceLabel}</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onOpenChat}
                  className="manga-btn-paper px-3.5 py-2 text-xs cursor-pointer"
                >
                  Konfirmasi via Live Chat
                </button>
                <a
                  href={DEVELOPER.telegram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="manga-btn-crimson px-3.5 py-2 text-xs inline-flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Telegram 24 Jam</span>
                </a>
              </div>
            </div>

            {/* Confirmation Form */}
            <form onSubmit={handleSubmitOrder} className="lg:col-span-7 manga-panel bg-[#FFFFFF] p-6 space-y-4">
              <div className="border-b-2 border-[#0A0A0A] pb-3 space-y-1">
                <h3 className="font-display text-xl text-[#0A0A0A]">
                  Kirim Konfirmasi Transfer Manual
                </h3>
                <p className="text-xs text-[#52504A] font-medium">
                  Setelah transfer tepat sebesar <strong>{selectedPkg.priceLabel}</strong> ke SeaBank <strong>{PAYMENT_METHODS.seabank.accountNumber}</strong>, isi formulir ini agar Admin segera menambahkan <strong>+{selectedPkg.limitAmount.toLocaleString('id-ID')} Limit</strong>.
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="topup-sender" className="font-mono text-xs font-bold text-[#0A0A0A] block uppercase">
                  Nama Pemilik Rekening / E-Wallet Pengirim *
                </label>
                <input
                  id="topup-sender"
                  type="text"
                  required
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Contoh: Budi Santoso (SeaBank / DANA / BCA)"
                  className="manga-input w-full px-3.5 py-2.5 text-sm font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="topup-note" className="font-mono text-xs font-bold text-[#0A0A0A] block uppercase">
                  Catatan / Jam Transfer (Opsional)
                </label>
                <textarea
                  id="topup-note"
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: Transfer pukul 14:20 WIB, mohon cepat diproses min!"
                  className="manga-input w-full px-3.5 py-2.5 text-sm font-medium resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full manga-btn-crimson py-3 text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>
                  {submitting
                    ? 'Mengirim Konfirmasi...'
                    : `Konfirmasi Transfer ${selectedPkg.name} (${selectedPkg.priceLabel})`}
                </span>
              </button>
            </form>
          </div>
        ) : (
          /* QRIS Otomatis 24 Jam — Maintenance Manga Panel */
          <div className="manga-panel bg-[#FFFFFF] p-8 sm:p-10 text-center space-y-5 screentone-light">
            <div className="w-16 h-16 mx-auto bg-[#D61F26] text-white border-[3px] border-[#0A0A0A] shadow-[5px_5px_0px_#0A0A0A] flex items-center justify-center">
              <Wrench className="w-8 h-8" />
            </div>
            <div className="space-y-2 max-w-lg mx-auto">
              <div className="inline-block manga-stamp px-3 py-1 text-xs">
                AKSES MAINTENANCE
              </div>
              <h3 className="font-display text-2xl sm:text-3xl text-[#0A0A0A]">
                QRIS Otomatis 24 Jam Sedang Perbaikan
              </h3>
              <p className="text-xs sm:text-sm text-[#35332E] leading-relaxed font-medium">
                Fitur pembayaran <strong>Otomatis QRIS 24 Jam</strong> saat ini sedang dalam tahap pemeliharaan sistem. Untuk sementara, silakan gunakan metode <strong>Manual SeaBank (901590547224 a.n. Wahyu Ramadhan)</strong> atau hubungi Admin via menu <strong>About → Telegram @WahyuDevWeb</strong>.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setPaymentTab('seabank')}
                className="manga-btn-ink px-5 py-2.5 text-xs cursor-pointer"
              >
                Pakai Manual SeaBank
              </button>
              <button
                type="button"
                onClick={onOpenAbout}
                className="manga-btn-paper px-5 py-2.5 text-xs cursor-pointer"
              >
                Buka Menu About (Telegram)
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Order History */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl text-[#0A0A0A]">
          {isAdmin ? 'Semua Riwayat Pesanan TopUp' : 'Riwayat TopUp Anda'}
        </h2>
        <div className="manga-panel overflow-hidden">
          {loadingOrders ? (
            <div className="p-8 text-center font-mono text-xs font-bold flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#D61F26]" />
              <span>Memuat riwayat pesanan...</span>
            </div>
          ) : orders.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#52504A] font-medium bg-[#FFFFFF]">
              Belum ada riwayat konfirmasi TopUp. Pilih paket di atas untuk mengisi ulang limit Anda.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#0A0A0A] text-[#FAF8F3] font-mono border-b-2 border-[#0A0A0A]">
                  <tr>
                    <th className="py-3 px-4 text-left">PAKET</th>
                    <th className="py-3 px-4 text-left">PENGIRIM</th>
                    <th className="py-3 px-4 text-left">LIMIT</th>
                    <th className="py-3 px-4 text-left">STATUS</th>
                    <th className="py-3 px-4 text-right">WAKTU</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0A0A0A]/15 bg-[#FFFFFF]">
                  {orders.map((o) => (
                    <tr key={o.id} className="hover:bg-[#FAF8F3]">
                      <td className="py-3 px-4 font-bold text-[#0A0A0A] whitespace-nowrap">
                        {o.packageName}
                        <div className="font-mono text-[10px] text-[#52504A]">
                          Rp {o.priceIdr.toLocaleString('id-ID')}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#35332E] whitespace-nowrap">
                        {o.senderName}
                        {isAdmin && (
                          <div className="font-mono text-[10px] text-[#52504A]">{o.email}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-[#0F7B53] whitespace-nowrap">
                        +{o.limitAmount.toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {o.status === 'approved' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#0F7B53] text-white font-mono text-[10px] font-bold border border-[#0A0A0A]">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>DISETUJUI</span>
                          </span>
                        ) : o.status === 'rejected' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#D61F26] text-white font-mono text-[10px] font-bold border border-[#0A0A0A]">
                            <XCircle className="w-3 h-3" />
                            <span>DITOLAK</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#FFF9E6] text-[#0A0A0A] font-mono text-[10px] font-bold border border-[#0A0A0A]">
                            <Clock className="w-3 h-3 text-[#D61F26]" />
                            <span>MENUNGGU</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[11px] text-[#52504A] whitespace-nowrap">
                        {formatTime(o.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

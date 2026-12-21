import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  CreditCard,
  ExternalLink,
  ImagePlus,
  Loader2,
  MessageSquare,
  QrCode,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wrench,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import { PAYMENT_METHODS, TOPUP_PACKAGES, type TopUpPackage } from '../data/topupPackages';
import { DEVELOPER } from '../data/developer';
import { compressImageFileToDataUrl } from '../utils/imageUpload';

export interface TopUpOrderItem {
  id: string;
  email: string;
  name: string;
  packageId: 'plus' | 'pro' | 'max';
  packageName: string;
  limitAmount: number;
  priceIdr: number;
  paymentMethod: 'seabank' | 'qris';
  senderName: string;
  note: string;
  proofImage?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  processedAt?: string;
}

interface TopUpViewProps {
  authHeader: string;
  isAdmin: boolean;
  limitBalance: number;
  totalLimitUsed: number;
  upstreamLimitTotal?: number;
  upstreamLimitUsed?: number;
  upstreamLimitRemaining?: number;
  onOpenChat: () => void;
  onOpenAbout: () => void;
}

export function TopUpView({
  authHeader,
  isAdmin,
  limitBalance,
  totalLimitUsed,
  upstreamLimitTotal,
  upstreamLimitUsed,
  upstreamLimitRemaining,
  onOpenChat,
  onOpenAbout,
}: TopUpViewProps) {
  const [selectedPkg, setSelectedPkg] = useState<TopUpPackage | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<'seabank' | 'qris' | null>(null);
  const [senderName, setSenderName] = useState('');
  const [note, setNote] = useState('');
  const [proofImage, setProofImage] = useState<string>('');
  const [proofName, setProofName] = useState<string>('');
  const [compressingProof, setCompressingProof] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [copiedRek, setCopiedRek] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [orders, setOrders] = useState<TopUpOrderItem[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

  const paymentSectionRef = useRef<HTMLElement | null>(null);
  const methodDetailRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  const handleSelectPackage = (pkg: TopUpPackage) => {
    setSelectedPkg(pkg);
    setSelectedMethod(null);
    setBanner(null);
    window.setTimeout(() => {
      paymentSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const handleSelectMethod = (method: 'seabank' | 'qris') => {
    setSelectedMethod(method);
    setBanner(null);
    window.setTimeout(() => {
      methodDetailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 120);
  };

  const handleCopyRek = () => {
    navigator.clipboard?.writeText(PAYMENT_METHODS.seabank.accountNumber).catch(() => {});
    setCopiedRek(true);
    window.setTimeout(() => setCopiedRek(false), 1800);
  };

  const handleProofFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBanner(null);
    setCompressingProof(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setProofImage(dataUrl);
      setProofName(file.name);
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal memproses foto bukti transaksi.',
      });
    } finally {
      setCompressingProof(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    if (!selectedPkg || !selectedMethod) {
      setBanner({ type: 'err', text: 'Pilih paket dan metode pembayaran terlebih dahulu.' });
      return;
    }
    if (!senderName.trim()) {
      setBanner({ type: 'err', text: 'Masukkan nama pemilik rekening / e-wallet pengirim.' });
      return;
    }
    if (!proofImage) {
      setBanner({
        type: 'err',
        text: 'Foto bukti transaksi berhasil WAJIB diunggah sebelum mengirim konfirmasi.',
      });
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
          paymentMethod: selectedMethod,
          senderName: senderName.trim(),
          note: note.trim(),
          proofImage,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        setBanner({ type: 'err', text: data.error || 'Gagal mengirim konfirmasi TopUp.' });
        return;
      }
      const methodLabel = selectedMethod === 'qris' ? 'QRIS' : 'SeaBank';
      setBanner({
        type: 'ok',
        text: `Konfirmasi ${selectedPkg.name} (${selectedPkg.priceLabel}) via ${methodLabel} beserta bukti foto berhasil dikirim! Admin akan memverifikasi dan menambahkan +${selectedPkg.limitAmount.toLocaleString('id-ID')} Limit.`,
      });
      setSenderName('');
      setNote('');
      setProofImage('');
      setProofName('');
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

  const displayLimit = isAdmin
    ? typeof upstreamLimitRemaining === 'number'
      ? Math.max(0, upstreamLimitRemaining)
      : typeof upstreamLimitTotal === 'number' && typeof upstreamLimitUsed === 'number'
      ? Math.max(0, upstreamLimitTotal - upstreamLimitUsed)
      : limitBalance
    : limitBalance;

  const displayUsed = isAdmin && typeof upstreamLimitUsed === 'number' ? upstreamLimitUsed : totalLimitUsed;

  const renderConfirmationForm = (method: 'seabank' | 'qris') => {
    if (!selectedPkg) return null;
    const isQris = method === 'qris';
    return (
      <form
        onSubmit={handleSubmitOrder}
        className="manga-panel bg-[#FFFFFF] p-5 sm:p-6 space-y-4"
      >
        <div className="border-b-2 border-[#0A0A0A] pb-3 space-y-1">
          <h3 className="font-display text-lg sm:text-xl text-[#0A0A0A]">
            {isQris ? 'Kirim Konfirmasi Transfer QRIS' : 'Kirim Konfirmasi Transfer Manual'}
          </h3>
          <p className="text-xs text-[#52504A] font-medium leading-relaxed">
            {isQris ? (
              <>
                Jika sudah berhasil transfer QRIS sebesar <strong>{selectedPkg.priceLabel}</strong>, wajib unggah screenshot bukti berhasil agar Admin menambahkan <strong>+{selectedPkg.limitAmount.toLocaleString('id-ID')} Limit</strong>.
              </>
            ) : (
              <>
                Setelah transfer tepat sebesar <strong>{selectedPkg.priceLabel}</strong> ke SeaBank <strong>{PAYMENT_METHODS.seabank.accountNumber}</strong>, wajib unggah foto bukti transfer berhasil agar Admin segera menambahkan <strong>+{selectedPkg.limitAmount.toLocaleString('id-ID')} Limit</strong>.
              </>
            )}
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`topup-sender-${method}`}
            className="font-mono text-xs font-bold text-[#0A0A0A] block uppercase"
          >
            Nama Pemilik Rekening / E-Wallet Pengirim *
          </label>
          <input
            id={`topup-sender-${method}`}
            type="text"
            required
            value={senderName}
            onChange={(e) => setSenderName(e.target.value)}
            placeholder="Contoh: Budi Santoso (SeaBank / DANA / BCA / GoPay)"
            className="manga-input w-full px-3.5 py-2.5 text-sm font-medium"
          />
        </div>

        {/* Mandatory Proof Photo Upload */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="font-mono text-xs font-bold text-[#0A0A0A] uppercase inline-flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5 text-[#D61F26]" />
              <span>Bukti Foto Transaksi Berhasil *</span>
            </label>
            <span className="px-2 py-0.5 bg-[#D61F26] text-white font-mono text-[9px] font-bold">
              WAJIB
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleProofFileChange}
            className="hidden"
          />

          {proofImage ? (
            <div className="border-[3px] border-[#0A0A0A] bg-[#FAF8F3] p-3 flex flex-col sm:flex-row sm:items-center gap-3 shadow-[3px_3px_0px_#0F7B53]">
              <button
                type="button"
                onClick={() => setLightboxImg(proofImage)}
                className="relative group w-24 h-24 shrink-0 border-2 border-[#0A0A0A] overflow-hidden cursor-pointer bg-[#FFFFFF]"
                title="Klik untuk memperbesar"
              >
                <img src={proofImage} alt="Bukti transfer" className="w-full h-full object-cover" />
                <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                  <ZoomIn className="w-5 h-5" />
                </span>
              </button>
              <div className="flex-1 min-w-0 space-y-1">
                <div className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#0F7B53]">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Foto bukti siap dikirim</span>
                </div>
                <div className="font-mono text-[11px] text-[#52504A] truncate">
                  {proofName || 'bukti-transaksi.jpg'}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="manga-btn-paper px-3 py-1 text-[11px] cursor-pointer"
                  >
                    Ganti Foto
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProofImage('');
                      setProofName('');
                    }}
                    className="px-3 py-1 bg-white text-[#D61F26] border-2 border-[#0A0A0A] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-[#D61F26] hover:text-white transition-colors"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={compressingProof}
              onClick={() => fileInputRef.current?.click()}
              className="w-full border-[2.5px] border-dashed border-[#0A0A0A] bg-[#FAF8F3] hover:bg-[#FFF9E6] p-5 flex flex-col items-center justify-center gap-2 text-center cursor-pointer transition-colors"
            >
              {compressingProof ? (
                <>
                  <Loader2 className="w-6 h-6 animate-spin text-[#D61F26]" />
                  <span className="font-mono text-xs font-bold text-[#0A0A0A]">
                    Mengompres foto bukti...
                  </span>
                </>
              ) : (
                <>
                  <div className="w-11 h-11 bg-[#FFFFFF] border-2 border-[#0A0A0A] shadow-[3px_3px_0px_#D61F26] flex items-center justify-center">
                    <ImagePlus className="w-5 h-5 text-[#0A0A0A]" />
                  </div>
                  <div className="font-display text-sm text-[#0A0A0A]">
                    Klik untuk Unggah Screenshot Bukti Berhasil
                  </div>
                  <div className="font-mono text-[10px] text-[#52504A]">
                    JPG / PNG / WebP · Otomatis dikompres agar cepat terkirim
                  </div>
                </>
              )}
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`topup-note-${method}`}
            className="font-mono text-xs font-bold text-[#0A0A0A] block uppercase"
          >
            Catatan / Jam Transfer (Opsional)
          </label>
          <textarea
            id={`topup-note-${method}`}
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Transfer pukul 14:20 WIB, mohon cepat diproses min!"
            className="manga-input w-full px-3.5 py-2.5 text-sm font-medium resize-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting || compressingProof}
          className="w-full manga-btn-crimson py-3 text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {submitting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <CheckCircle2 className="w-4 h-4" />
          )}
          <span>
            {submitting
              ? 'Mengirim Konfirmasi + Bukti...'
              : `Kirim Konfirmasi ${isQris ? 'QRIS' : 'SeaBank'} (${selectedPkg.priceLabel})`}
          </span>
        </button>

        {/* Direct Proof Channels: Live Chat & Telegram */}
        <div className="pt-2 border-t-2 border-dashed border-[#0A0A0A]/25 space-y-2">
          <div className="font-mono text-[10px] font-bold text-[#52504A] uppercase text-center">
            Atau kirim gambar bukti langsung ke Admin via:
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenChat}
              className="manga-btn-ink py-2.5 px-3 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#19C37D]" />
              <span>Kirim Gambar via Live Chat</span>
            </button>
            <a
              href={DEVELOPER.telegram}
              target="_blank"
              rel="noopener noreferrer"
              className="manga-btn-paper py-2.5 px-3 text-xs inline-flex items-center justify-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5 text-[#1D9BF0]" />
              <span>Kirim via Telegram</span>
              <ExternalLink className="w-3 h-3 opacity-60" />
            </a>
          </div>
        </div>
      </form>
    );
  };

  return (
    <div className="space-y-9">
      {/* Bold Manga Hero Header */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="border-[3px] border-[#0A0A0A] shadow-[8px_8px_0px_#0A0A0A] bg-[#FFFFFF] overflow-hidden"
      >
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
              Semua endpoint memakai 1 jalur API Key server milik Admin secara otomatis—Anda cukup isi ulang Limit di sini. Pilih paket terlebih dahulu, lalu pilih metode pembayaran dan unggah foto bukti transaksi berhasil.
            </p>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            <motion.div
              whileHover={{ y: -2 }}
              className="bg-[#0A0A0A] text-[#FAF8F3] border-[3px] border-[#0A0A0A] shadow-[4px_4px_0px_#D61F26] p-4 space-y-1"
            >
              <div className="font-mono text-[10px] font-bold text-[#FF6B6B] flex items-center gap-1">
                <Coins className="w-3.5 h-3.5" />
                <span>{isAdmin ? 'SISA LIMIT SERVER' : 'SISA LIMIT'}</span>
              </div>
              <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-white">
                {displayLimit.toLocaleString('id-ID')}
              </div>
              <div className="font-mono text-[10px] text-[#DCDAD2]">
                {isAdmin && typeof upstreamLimitTotal === 'number'
                  ? `Dari ${upstreamLimitTotal.toLocaleString('id-ID')}`
                  : 'Siap Dipakai'}
              </div>
            </motion.div>

            <motion.div
              whileHover={{ y: -2 }}
              className="bg-[#FFFFFF] text-[#0A0A0A] border-[3px] border-[#0A0A0A] shadow-[4px_4px_0px_#0A0A0A] p-4 space-y-1"
            >
              <div className="font-mono text-[10px] font-bold text-[#52504A]">
                LIMIT TERPAKAI
              </div>
              <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#0A0A0A]">
                {displayUsed.toLocaleString('id-ID')}
              </div>
              <div className="font-mono text-[10px] text-[#0F7B53] font-bold">
                1 Req = 1 Limit
              </div>
            </motion.div>
          </div>
        </div>
      </motion.section>

      {/* Step 1: 3 Manga Pricing Cards: Plus, Pro, Max */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4 border-b-[3px] border-[#0A0A0A] pb-3">
          <h2 className="font-display text-2xl text-[#0A0A0A]">1. Pilih Paket Limit</h2>
          <span className="font-mono text-xs font-bold text-[#D61F26]">RESMI &amp; AMAN</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {TOPUP_PACKAGES.map((pkg, idx) => {
            const active = selectedPkg?.id === pkg.id;
            return (
              <motion.button
                key={pkg.id}
                type="button"
                initial={{ opacity: 0, y: 20, scale: 0.96 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ type: 'spring', stiffness: 320, damping: 24, delay: idx * 0.06 }}
                whileHover={{ y: -5, transition: { duration: 0.15 } }}
                whileTap={{ scale: 0.97 }}
                onClick={() => handleSelectPackage(pkg)}
                className={`text-left border-[3px] border-[#0A0A0A] p-6 flex flex-col justify-between gap-5 transition-colors cursor-pointer relative ${
                  active
                    ? 'bg-[#0A0A0A] text-[#FAF8F3] shadow-[8px_8px_0px_#D61F26]'
                    : pkg.highlight
                    ? 'bg-[#FFF9E6] text-[#0A0A0A] shadow-[6px_6px_0px_#0A0A0A] hover:bg-[#FFF3CC]'
                    : 'bg-[#FFFFFF] text-[#0A0A0A] shadow-[6px_6px_0px_#0A0A0A] hover:bg-[#FAF8F3]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-[10px] font-bold px-2.5 py-0.5 border-2 border-[#0A0A0A] ${
                        active || pkg.highlight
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
                    active ? 'bg-[#D61F26] text-white' : 'bg-[#FAF8F3] text-[#0A0A0A]'
                  }`}
                >
                  {active ? 'PAKET DIPILIH · LANJUT KE PEMBAYARAN ↓' : 'PILIH PAKET INI'}
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Step 2: Payment Method Selector (Details stay HIDDEN until user clicks SeaBank or QRIS!) */}
      <section ref={paymentSectionRef} className="space-y-4 scroll-mt-28">
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b-[3px] border-[#0A0A0A] pb-3">
          <h2 className="font-display text-2xl text-[#0A0A0A]">2. Metode Pembayaran</h2>
          {selectedPkg ? (
            <span className="font-mono text-xs font-bold text-[#0F7B53]">
              {selectedPkg.name} · {selectedPkg.priceLabel} (+{selectedPkg.limitAmount.toLocaleString('id-ID')} Limit)
            </span>
          ) : (
            <span className="font-mono text-xs font-bold text-[#52504A]">
              Pilih paket di langkah 1 dulu
            </span>
          )}
        </div>

        <AnimatePresence mode="wait">
          {!selectedPkg ? (
            <motion.div
              key="no-pkg"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="manga-panel bg-[#FAF8F3] screentone-light p-6 text-center space-y-2"
            >
              <div className="font-display text-base text-[#0A0A0A]">
                Silakan klik salah satu paket di atas terlebih dahulu
              </div>
              <p className="text-xs text-[#52504A] font-medium">
                Setelah memilih paket, halaman otomatis mengarah ke sini untuk memilih metode <strong>Manual SeaBank</strong> atau <strong>Otomatis QRIS</strong>.
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="method-picker"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <motion.button
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.985 }}
                  onClick={() => handleSelectMethod('seabank')}
                  className={`p-4 border-[3px] border-[#0A0A0A] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors ${
                    selectedMethod === 'seabank'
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
                      <div
                        className={`font-mono text-[11px] truncate ${
                          selectedMethod === 'seabank'
                            ? 'text-[#19C37D]'
                            : 'text-[#0F7B53] font-bold'
                        }`}
                      >
                        AKTIF · Klik untuk lihat rekening
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 bg-[#0F7B53] text-white font-mono text-[10px] font-bold border border-[#0A0A0A] shrink-0">
                    {selectedMethod === 'seabank' ? 'DIPILIH' : 'READY'}
                  </span>
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.985 }}
                  onClick={() => handleSelectMethod('qris')}
                  className={`p-4 border-[3px] border-[#0A0A0A] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors ${
                    selectedMethod === 'qris'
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
                      <div
                        className={`font-mono text-[11px] truncate ${
                          selectedMethod === 'qris'
                            ? 'text-[#FF6B6B]'
                            : 'text-[#D61F26] font-bold'
                        }`}
                      >
                        Maintenance · Klik untuk detail
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 bg-[#D61F26] text-white font-mono text-[10px] font-bold border border-[#0A0A0A] shrink-0">
                    {selectedMethod === 'qris' ? 'DIPILIH' : 'MT'}
                  </span>
                </motion.button>
              </div>

              {!selectedMethod && (
                <div className="border-2 border-dashed border-[#0A0A0A] bg-[#FFFFFF] px-4 py-3 text-center font-mono text-xs font-bold text-[#52504A]">
                  ↑ Klik salah satu tombol metode pembayaran di atas untuk menampilkan detail rekening / QRIS &amp; formulir bukti transfer.
                </div>
              )}

              {banner && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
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
                </motion.div>
              )}

              <div ref={methodDetailRef} className="scroll-mt-28">
                <AnimatePresence mode="wait">
                  {selectedMethod === 'seabank' && (
                    <motion.div
                      key="detail-seabank"
                      initial={{ opacity: 0, y: 14, scale: 0.99 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.22 }}
                      className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
                    >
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
                            <div className="font-mono text-[10px] font-bold text-[#52504A]">
                              BANK TUJUAN
                            </div>
                            <div className="font-display text-xl">
                              {PAYMENT_METHODS.seabank.bankName}
                            </div>
                          </div>

                          <div>
                            <div className="font-mono text-[10px] font-bold text-[#52504A]">
                              NOMOR REKENING
                            </div>
                            <div className="flex items-center justify-between gap-2 mt-1">
                              <code className="font-mono text-xl sm:text-2xl font-bold tracking-wider text-[#0A0A0A]">
                                {PAYMENT_METHODS.seabank.accountNumber}
                              </code>
                              <button
                                type="button"
                                onClick={handleCopyRek}
                                className="manga-btn-ink px-3 py-1.5 text-[11px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                              >
                                {copiedRek ? (
                                  <Check className="w-3.5 h-3.5" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                                <span>{copiedRek ? 'Disalin' : 'Salin'}</span>
                              </button>
                            </div>
                          </div>

                          <div className="pt-2 border-t-2 border-dashed border-[#0A0A0A]/30">
                            <div className="font-mono text-[10px] font-bold text-[#52504A]">
                              NAMA REKENING
                            </div>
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
                            <span className="font-bold text-base text-[#FF6B6B]">
                              {selectedPkg.priceLabel}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* SeaBank Mandatory Proof Confirmation Form */}
                      <div className="lg:col-span-7">{renderConfirmationForm('seabank')}</div>
                    </motion.div>
                  )}

                  {selectedMethod === 'qris' && (
                    <motion.div
                      key="detail-qris"
                      initial={{ opacity: 0, y: 14, scale: 0.99 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.22 }}
                      className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
                    >
                      {/* Honest QRIS Maintenance Notice */}
                      <div className="lg:col-span-5 manga-panel bg-[#FFFFFF] p-6 text-center space-y-4 screentone-light">
                        <div className="w-14 h-14 mx-auto bg-[#D61F26] text-white border-[3px] border-[#0A0A0A] shadow-[4px_4px_0px_#0A0A0A] flex items-center justify-center">
                          <Wrench className="w-7 h-7" />
                        </div>
                        <div className="space-y-1.5">
                          <div className="inline-block manga-stamp px-2.5 py-0.5 text-[10px]">
                            AKSES MAINTENANCE
                          </div>
                          <h3 className="font-display text-xl text-[#0A0A0A]">
                            QRIS Otomatis 24 Jam Sedang Perbaikan
                          </h3>
                          <p className="text-xs text-[#35332E] leading-relaxed font-medium">
                            Scan QRIS otomatis sedang dalam tahap pemeliharaan. Untuk transfer baru, silakan gunakan <strong>Manual SeaBank</strong>. Jika Anda sudah terlanjur transfer via QRIS manual dari Admin, unggah foto bukti di formulir sebelah kanan.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleSelectMethod('seabank')}
                            className="manga-btn-ink px-4 py-2 text-xs cursor-pointer"
                          >
                            Pindah ke SeaBank
                          </button>
                          <button
                            type="button"
                            onClick={onOpenAbout}
                            className="manga-btn-paper px-4 py-2 text-xs cursor-pointer"
                          >
                            Hubungi Admin
                          </button>
                        </div>
                      </div>

                      {/* QRIS Mandatory Proof Confirmation Form */}
                      <div className="lg:col-span-7">{renderConfirmationForm('qris')}</div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Order History */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 26 }}
        className="space-y-4"
      >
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
                    <th className="py-3 px-4 text-left">BUKTI</th>
                    <th className="py-3 px-4 text-left">LIMIT</th>
                    <th className="py-3 px-4 text-left">STATUS</th>
                    <th className="py-3 px-4 text-right">WAKTU</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0A0A0A]/15 bg-[#FFFFFF]">
                  {orders.map((o) => (
                    <tr key={o.id} className="hover:bg-[#FAF8F3] transition-colors">
                      <td className="py-3 px-4 font-bold text-[#0A0A0A] whitespace-nowrap">
                        {o.packageName}
                        <div className="font-mono text-[10px] text-[#52504A]">
                          Rp {o.priceIdr.toLocaleString('id-ID')} · {o.paymentMethod === 'qris' ? 'QRIS' : 'SeaBank'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#35332E] whitespace-nowrap">
                        {o.senderName}
                        {isAdmin && (
                          <div className="font-mono text-[10px] text-[#52504A]">{o.email}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {o.proofImage ? (
                          <button
                            type="button"
                            onClick={() => setLightboxImg(o.proofImage || null)}
                            className="w-11 h-11 border-2 border-[#0A0A0A] overflow-hidden cursor-pointer hover:shadow-[2px_2px_0px_#D61F26] transition-shadow block bg-[#FAF8F3]"
                            title="Lihat foto bukti"
                          >
                            <img
                              src={o.proofImage}
                              alt="Bukti TopUp"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ) : (
                          <span className="font-mono text-[10px] text-[#9E9B93]">—</span>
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
      </motion.section>

      {/* Proof Image Lightbox */}
      <AnimatePresence>
        {lightboxImg && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxImg(null)}
            className="fixed inset-0 z-50 bg-[#0A0A0A]/90 backdrop-blur-sm flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Preview Bukti Transaksi"
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-2xl max-h-[88vh] bg-[#FAF8F3] border-[3px] border-[#0A0A0A] shadow-[8px_8px_0px_#D61F26] p-2"
            >
              <button
                type="button"
                onClick={() => setLightboxImg(null)}
                aria-label="Tutup preview"
                className="absolute -top-3 -right-3 w-9 h-9 bg-[#D61F26] text-white border-2 border-[#0A0A0A] flex items-center justify-center cursor-pointer shadow-[2px_2px_0px_#0A0A0A]"
              >
                <X className="w-4 h-4" />
              </button>
              <img
                src={lightboxImg}
                alt="Bukti Transaksi"
                className="max-h-[82vh] w-auto object-contain border border-[#0A0A0A]"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

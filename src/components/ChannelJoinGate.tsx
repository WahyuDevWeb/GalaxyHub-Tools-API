import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  ExternalLink,
  Lock,
  LogOut,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import { DEVELOPER } from '../data/developer';

interface ChannelJoinGateProps {
  userName: string;
  onConfirmJoined: () => Promise<void>;
  onSignOut: () => void;
}

export function ChannelJoinGate({ userName, onConfirmJoined, onSignOut }: ChannelJoinGateProps) {
  const [openedLink, setOpenedLink] = useState(false);
  const [checked, setChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleConfirm = async () => {
    if (!openedLink) {
      setError('Buka saluran WhatsApp dulu lewat Langkah 01.');
      return;
    }
    if (!checked) {
      setError('Centang konfirmasi di Langkah 02 untuk membuka akses.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onConfirmJoined();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan status bergabung.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0A0A0A]/80 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="channel-gate-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        className="w-full max-w-[440px] bg-[#FAF8F3] border-[3px] border-[#0A0A0A] shadow-[8px_8px_0px_#0A0A0A] overflow-hidden"
      >
        {/* Top Ink Header Strip */}
        <div className="bg-[#0A0A0A] px-5 py-3 flex items-center justify-between border-b-[3px] border-[#0A0A0A]">
          <div className="flex items-center gap-2 font-mono text-[11px] font-bold tracking-wider text-[#FAF8F3]">
            <Lock className="w-3.5 h-3.5 text-[#D61F26]" />
            <span>VERIFIKASI KOMUNITAS</span>
          </div>
          <span className="font-mono text-[10px] font-bold px-2 py-0.5 bg-[#D61F26] text-white">
            WAJIB
          </span>
        </div>

        {/* Hero Identity Block */}
        <div className="px-6 pt-6 pb-4 text-center screentone-light border-b-2 border-[#0A0A0A]/15">
          <div className="mx-auto mb-3.5 w-14 h-14 bg-[#0F7B53] border-[3px] border-[#0A0A0A] shadow-[4px_4px_0px_#0A0A0A] flex items-center justify-center">
            <MessageCircle className="w-7 h-7 text-white" strokeWidth={2.4} />
          </div>
          <h2
            id="channel-gate-title"
            className="font-display text-2xl sm:text-[1.65rem] text-[#0A0A0A] leading-tight"
          >
            Gabung Saluran Resmi
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-[#52504A] leading-relaxed font-medium max-w-[330px] mx-auto">
            Halo <strong className="text-[#0A0A0A]">{userName}</strong>, ikuti saluran WhatsApp GalaxyHub untuk membuka seluruh tools &amp; update endpoint terbaru.
          </p>
        </div>

        {/* Clean 2-Step Action Area */}
        <div className="p-6 space-y-3 bg-[#FAF8F3]">
          {/* Step 1: Open Channel */}
          <a
            href={DEVELOPER.whatsappChannel}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              setOpenedLink(true);
              setError('');
            }}
            className={`w-full px-4 py-3.5 border-2 border-[#0A0A0A] shadow-[4px_4px_0px_#0A0A0A] flex items-center justify-between gap-3 transition-transform active:translate-x-[2px] active:translate-y-[2px] active:shadow-none cursor-pointer ${
              openedLink ? 'bg-[#FFFFFF] text-[#0A0A0A]' : 'bg-[#0F7B53] text-white hover:bg-[#0D6B48]'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={`w-7 h-7 shrink-0 border-2 border-[#0A0A0A] font-mono text-xs font-bold flex items-center justify-center ${
                  openedLink ? 'bg-[#0F7B53] text-white' : 'bg-[#0A0A0A] text-white'
                }`}
              >
                {openedLink ? <Check className="w-4 h-4" strokeWidth={3} /> : '01'}
              </span>
              <div className="text-left min-w-0">
                <div className="text-xs sm:text-sm font-bold leading-tight truncate">
                  {openedLink ? 'Saluran WhatsApp Dibuka' : 'Buka & Ikuti Saluran WA'}
                </div>
                <div
                  className={`text-[11px] truncate ${
                    openedLink ? 'text-[#0F7B53] font-semibold' : 'text-white/85'
                  }`}
                >
                  {openedLink ? 'Lanjut centang konfirmasi di bawah' : `Resmi · ${DEVELOPER.name}`}
                </div>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 shrink-0" />
          </a>

          {/* Step 2: Confirm Checkbox */}
          <button
            type="button"
            onClick={() => {
              if (!openedLink) {
                setError('Klik Langkah 01 untuk membuka saluran WhatsApp terlebih dahulu.');
                return;
              }
              setChecked((c) => !c);
              setError('');
            }}
            className={`w-full px-4 py-3.5 border-2 border-[#0A0A0A] flex items-center gap-3 text-left transition-colors cursor-pointer ${
              checked
                ? 'bg-[#FFFFFF] text-[#0A0A0A] shadow-[4px_4px_0px_#0A0A0A]'
                : 'bg-[#F2EFE8] text-[#35332E] hover:bg-[#FFFFFF]'
            } ${!openedLink ? 'opacity-60' : ''}`}
          >
            <span
              className={`w-7 h-7 shrink-0 border-2 border-[#0A0A0A] flex items-center justify-center transition-colors ${
                checked ? 'bg-[#0A0A0A] text-white' : 'bg-white text-[#52504A]'
              }`}
            >
              {checked ? <Check className="w-4 h-4" strokeWidth={3} /> : <span className="font-mono text-xs font-bold">02</span>}
            </span>
            <span className="text-xs sm:text-[13px] font-bold leading-snug">
              Saya sudah bergabung di saluran WhatsApp GalaxyHub
            </span>
          </button>

          {/* Inline Error (Right Above Primary Button) */}
          {error && (
            <div className="border-2 border-[#0A0A0A] bg-[#D61F26] text-white px-3.5 py-2.5 text-xs font-bold text-center">
              {error}
            </div>
          )}

          {/* Primary Unlock CTA */}
          <div className="pt-2">
            <button
              type="button"
              disabled={!openedLink || !checked || submitting}
              onClick={handleConfirm}
              className="manga-btn-ink w-full py-3.5 px-5 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{submitting ? 'Membuka Akses...' : 'Masuk ke GalaxyHub'}</span>
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </button>
          </div>

          {/* Subtle Sign Out Footer */}
          <div className="pt-1 text-center">
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#52504A] hover:text-[#D61F26] transition-colors cursor-pointer py-1"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar akun (data tetap aman)</span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

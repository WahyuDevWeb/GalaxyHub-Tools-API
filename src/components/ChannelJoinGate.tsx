import { useState } from 'react';
import { motion } from 'framer-motion';
import { CheckSquare, ExternalLink, Lock, LogOut, ShieldCheck, Square } from 'lucide-react';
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
    if (!openedLink || !checked) {
      setError('Silakan buka link saluran WhatsApp terlebih dahulu lalu centang konfirmasi.');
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
      className="fixed inset-0 z-50 bg-[#0A0A0A]/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="channel-gate-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-[500px] manga-panel screentone-light p-6 sm:p-8 space-y-5"
      >
        <div className="bg-[#FFFFFF] border-2 border-[#0A0A0A] p-4 sm:p-5 space-y-2 shadow-[4px_4px_0px_#0A0A0A]">
          <div className="inline-flex items-center gap-1.5 manga-stamp px-2.5 py-0.5 text-[11px]">
            <Lock className="w-3 h-3" />
            <span>AKSES WAJIB</span>
          </div>
          <h2
            id="channel-gate-title"
            className="font-display text-2xl sm:text-[1.7rem] text-[#0A0A0A] leading-tight"
          >
            Wajib Gabung Saluran WhatsApp
          </h2>
          <p className="text-xs sm:text-sm text-[#35332E] leading-relaxed font-medium">
            Halo <strong>{userName}</strong>! Sebelum mengakses 72 endpoint &amp; tools GalaxyHub, Anda wajib bergabung ke saluran resmi WhatsApp kami. Tanpa bergabung, website tetap terkunci.
          </p>
        </div>

        <div className="space-y-3">
          <a
            href={DEVELOPER.whatsappChannel}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              setOpenedLink(true);
              setError('');
            }}
            className="manga-btn-crimson w-full py-3.5 px-5 text-sm flex items-center justify-center gap-2 cursor-pointer text-center"
          >
            <span>1. Gabung Saluran WhatsApp Sekarang</span>
            <ExternalLink className="w-4 h-4 shrink-0" />
          </a>

          <button
            type="button"
            onClick={() => {
              if (!openedLink) {
                setError('Klik tombol "1. Gabung Saluran WhatsApp Sekarang" terlebih dahulu.');
                return;
              }
              setChecked((c) => !c);
              setError('');
            }}
            className={`w-full p-3.5 border-2 border-[#0A0A0A] text-left flex items-start gap-3 transition-colors cursor-pointer ${
              checked ? 'bg-[#0A0A0A] text-[#FAF8F3]' : 'bg-[#FFFFFF] text-[#0A0A0A] hover:bg-[#F2EFE8]'
            } ${!openedLink ? 'opacity-65' : ''}`}
          >
            {checked ? (
              <CheckSquare className="w-5 h-5 shrink-0 text-[#FF6B6B] mt-0.5" />
            ) : (
              <Square className="w-5 h-5 shrink-0 mt-0.5" />
            )}
            <span className="text-xs sm:text-sm font-bold leading-snug">
              Saya sudah bergabung dan mengikuti saluran WhatsApp resmi GalaxyHub ({DEVELOPER.name}).
            </span>
          </button>
        </div>

        {error && (
          <div className="border-2 border-[#0A0A0A] bg-[#D61F26] text-white px-3.5 py-2.5 text-xs font-semibold">
            {error}
          </div>
        )}

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            disabled={!openedLink || !checked || submitting}
            onClick={handleConfirm}
            className="manga-btn-ink w-full py-3.5 px-5 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{submitting ? 'Memverifikasi...' : '2. Saya Sudah Bergabung — Buka Web'}</span>
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="w-full py-2 text-xs font-bold text-[#52504A] hover:text-[#D61F26] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar Akun (Data akun tetap aman)</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}

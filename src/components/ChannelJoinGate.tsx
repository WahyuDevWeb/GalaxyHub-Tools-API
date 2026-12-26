import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  ExternalLink,
  LogOut,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import { ASSETS, DEVELOPER } from '../data/developer';
import { AutoDismissAlert } from './AutoDismissAlert';

const CHANNEL_OPENED_PREFIX = 'gh_channel_opened:';

export function clearChannelOpenedState(email?: string | null) {
  if (!email) return;
  try {
    window.localStorage.removeItem(`${CHANNEL_OPENED_PREFIX}${email.trim().toLowerCase()}`);
  } catch {
    // Ignore storage errors
  }
}

function readChannelOpenedState(email?: string | null): boolean {
  if (!email) return false;
  try {
    return window.localStorage.getItem(`${CHANNEL_OPENED_PREFIX}${email.trim().toLowerCase()}`) === '1';
  } catch {
    return false;
  }
}

function saveChannelOpenedState(email?: string | null) {
  if (!email) return;
  try {
    window.localStorage.setItem(`${CHANNEL_OPENED_PREFIX}${email.trim().toLowerCase()}`, '1');
  } catch {
    // Ignore storage errors
  }
}

interface ChannelJoinGateProps {
  userName: string;
  userEmail?: string;
  onConfirmJoined: () => Promise<void>;
  onSignOut: () => void;
}

export function ChannelJoinGate({
  userName,
  userEmail,
  onConfirmJoined,
  onSignOut,
}: ChannelJoinGateProps) {
  const [openedLink, setOpenedLink] = useState<boolean>(() => readChannelOpenedState(userEmail));
  const [checked, setChecked] = useState<boolean>(() => readChannelOpenedState(userEmail));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [avatarFailed, setAvatarFailed] = useState(false);

  const handleConfirm = async () => {
    if (!openedLink) {
      setError('Buka saluran WhatsApp terlebih dahulu lewat tombol hijau.');
      return;
    }
    if (!checked) {
      setError('Centang konfirmasi sudah bergabung sebelum masuk.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onConfirmJoined();
      clearChannelOpenedState(userEmail);
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      if (/failed to fetch|networkerror|load failed/i.test(raw)) {
        setError(
          'Koneksi terputus saat menghubungi server. Pastikan internet aktif lalu ketuk "Masuk Sekarang" lagi.'
        );
      } else {
        setError(raw || 'Gagal menyimpan status bergabung.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.14 }}
      className="fixed inset-0 z-50 bg-[#0A0A0A]/85 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="channel-gate-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 460, damping: 34, mass: 0.72 }}
        className="w-full max-w-[420px] bg-[#FFFFFF] border-[3px] border-[#0A0A0A] shadow-[10px_10px_0px_#0A0A0A] overflow-hidden will-change-transform"
      >
        {/* Dramatic Compact Manga Banner Header */}
        <div className="relative h-40 bg-[#0A0A0A] overflow-hidden border-b-[3px] border-[#0A0A0A]">
          <motion.img
            initial={{ scale: 1.08 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            src={ASSETS.mangaChannelBanner}
            alt="Komunitas GalaxyHub"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/45 to-transparent" />
          <div className="relative z-10 h-full px-5 pt-3.5 pb-6 flex flex-col">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <span className="font-mono text-[10px] font-bold tracking-wide text-[#FAF8F3] bg-[#0A0A0A]/80 border border-white/30 px-2 py-0.5">
                GalaxyHub Tools &amp; API
              </span>
              <span className="font-mono text-[10px] font-bold px-2 py-0.5 bg-[#D61F26] text-white border border-white/25 shrink-0">
                WAJIB
              </span>
            </div>
            <div className="flex-1 flex items-center">
              <h2
                id="channel-gate-title"
                className="font-display text-2xl text-[#FAF8F3] leading-none tracking-tight pr-16"
              >
                Gabung Saluran WA
              </h2>
            </div>
          </div>
        </div>

        {/* Overlapping Official Creator Badge + WhatsApp Emblem */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 24, delay: 0.08 }}
          className="px-5 -mt-6 relative z-20 flex items-end justify-between"
        >
          <div className="flex items-center gap-2.5 bg-[#FFFFFF] border-2 border-[#0A0A0A] shadow-[3px_3px_0px_#0A0A0A] px-2.5 py-1.5">
            {!avatarFailed ? (
              <img
                src={ASSETS.developerAvatar}
                alt={DEVELOPER.name}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-8 h-8 object-cover border border-[#0A0A0A]"
              />
            ) : (
              <div className="w-8 h-8 bg-[#0A0A0A] text-[#FAF8F3] border border-[#0A0A0A] font-display text-xs flex items-center justify-center shrink-0">
                WR
              </div>
            )}
            <div className="leading-tight">
              <div className="text-xs font-bold text-[#0A0A0A] flex items-center gap-1">
                <span>{DEVELOPER.name}</span>
                <BadgeCheck className="w-3.5 h-3.5 text-[#1D9BF0]" />
              </div>
              <div className="font-mono text-[10px] text-[#52504A]">{DEVELOPER.telegramHandle}</div>
            </div>
          </div>

          <motion.div
            whileHover={{ rotate: -6, scale: 1.06 }}
            className="w-11 h-11 bg-[#0F7B53] border-2 border-[#0A0A0A] shadow-[3px_3px_0px_#0A0A0A] flex items-center justify-center shrink-0"
          >
            <MessageCircle className="w-5 h-5 text-white" strokeWidth={2.5} />
          </motion.div>
        </motion.div>

        {/* Clean Action Body */}
        <div className="px-5 pt-4 pb-5 space-y-4">
          <p className="text-xs sm:text-[13px] text-[#52504A] leading-relaxed font-medium">
            Halo <strong className="text-[#0A0A0A]">{userName}</strong>, ikuti saluran WhatsApp resmi untuk info update endpoint &amp; fitur baru sekaligus membuka akses penuh website.
          </p>

          {/* Compact 2-Step Visual Progress */}
          <div className="flex items-center gap-2 font-mono text-[10px] font-bold">
            <div className="flex-1 h-2 border border-[#0A0A0A] bg-[#ECEAE3] overflow-hidden">
              <motion.div
                initial={false}
                animate={{ scaleX: openedLink ? 1 : 0 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="w-full h-full bg-[#0F7B53] origin-left"
              />
            </div>
            <div className="flex-1 h-2 border border-[#0A0A0A] bg-[#ECEAE3] overflow-hidden">
              <motion.div
                initial={false}
                animate={{ scaleX: checked ? 1 : 0 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="w-full h-full bg-[#0A0A0A] origin-left"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <motion.a
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.96, x: 2, y: 2 }}
              href={DEVELOPER.whatsappChannel}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                saveChannelOpenedState(userEmail);
                setOpenedLink(true);
                setError('');
              }}
              className={`w-full px-4 py-3 border-2 border-[#0A0A0A] shadow-[4px_4px_0px_#0A0A0A] flex items-center justify-between gap-2 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                openedLink
                  ? 'bg-[#FAF8F3] text-[#0F7B53]'
                  : 'bg-[#0F7B53] text-white hover:bg-[#0D6B48]'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {openedLink ? <Check className="w-4 h-4" strokeWidth={3} /> : <MessageCircle className="w-4 h-4" />}
                <span>{openedLink ? 'Saluran Sudah Dibuka' : 'Buka Saluran WhatsApp'}</span>
              </span>
              <ExternalLink className="w-4 h-4 shrink-0" />
            </motion.a>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                if (!openedLink) {
                  setError('Klik "Buka Saluran WhatsApp" terlebih dahulu.');
                  return;
                }
                setChecked((c) => !c);
                setError('');
              }}
              className={`w-full px-3.5 py-2.5 border-2 border-[#0A0A0A] flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                checked ? 'bg-[#0A0A0A] text-[#FAF8F3]' : 'bg-[#F2EFE8] text-[#0A0A0A] hover:bg-[#FAF8F3]'
              } ${!openedLink ? 'opacity-60' : ''}`}
            >
              <motion.span
                animate={checked ? { scale: [0.8, 1.15, 1] } : { scale: 1 }}
                transition={{ duration: 0.2 }}
                className={`w-5 h-5 shrink-0 border-2 flex items-center justify-center ${
                  checked ? 'border-[#FAF8F3] bg-[#0F7B53] text-white' : 'border-[#0A0A0A] bg-white'
                }`}
              >
                {checked && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
              </motion.span>
              <span className="text-xs font-bold leading-snug">
                Ya, saya sudah bergabung ke Saluran WhatsApp
              </span>
            </motion.button>
          </div>

          <AutoDismissAlert
            show={Boolean(error)}
            messageKey={error}
            variant="err"
            onDismiss={() => setError('')}
          >
            {error}
          </AutoDismissAlert>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            disabled={!openedLink || !checked || submitting}
            onClick={handleConfirm}
            className="manga-btn-crimson w-full py-3 px-5 text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{submitting ? 'Membuka Akses...' : 'Masuk Sekarang'}</span>
            {!submitting && <ArrowRight className="w-4 h-4" />}
          </motion.button>

          <div className="text-center">
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={onSignOut}
              className="manga-tap inline-flex items-center gap-1.5 text-[11px] font-bold text-[#52504A] hover:text-[#D61F26] cursor-pointer py-0.5"
            >
              <LogOut className="w-3 h-3" />
              <span>Keluar akun</span>
            </motion.button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { AutoDismissAlert } from './AutoDismissAlert';

interface DeleteAccountModalProps {
  open: boolean;
  email: string;
  onClose: () => void;
  onConfirmDelete: () => Promise<void>;
}

export function DeleteAccountModal({
  open,
  email,
  onClose,
  onConfirmDelete,
}: DeleteAccountModalProps) {
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (confirmText.trim().toUpperCase() !== 'HAPUS') {
      setError('Ketik kata HAPUS dengan benar untuk melanjutkan.');
      return;
    }
    setError('');
    setDeleting(true);
    try {
      await onConfirmDelete();
      setConfirmText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus akun secara permanen.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
          className="fixed inset-0 z-50 bg-[#0A0A0A]/84 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => !deleting && onClose()}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: 'spring', stiffness: 460, damping: 34, mass: 0.72 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md manga-panel bg-[#FFFFFF] will-change-transform"
          >
            <div className="bg-[#D61F26] text-white px-5 py-4 flex items-center justify-between border-b-[3px] border-[#0A0A0A]">
              <div className="flex items-center gap-2 font-display text-base">
                <AlertTriangle className="w-5 h-5" />
                <span>Hapus Akun Permanen</span>
              </div>
              <button
                type="button"
                disabled={deleting}
                onClick={onClose}
                className="p-1 border border-white/50 hover:bg-[#0A0A0A] cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <p className="text-xs sm:text-sm text-[#35332E] leading-relaxed font-medium">
                Tindakan ini akan menghapus akun <strong>{email}</strong> sampai ke akar secara permanen, termasuk password, API key pribadi, API key eksternal, favorit, dan riwayat request. Data tidak bisa dikembalikan.
              </p>
              <div className="bg-[#F2EFE8] border-2 border-[#0A0A0A] p-3 text-xs text-[#0A0A0A]">
                Catatan: Jika Anda hanya ingin keluar sementara, gunakan tombol <strong>Keluar Akun</strong> — data Anda tetap tersimpan aman dan tidak hilang.
              </div>

              <div className="space-y-1.5">
                <label htmlFor="delete-confirm-input" className="block text-xs font-bold text-[#0A0A0A]">
                  Ketik <span className="font-mono text-[#D61F26]">HAPUS</span> untuk konfirmasi:
                </label>
                <input
                  id="delete-confirm-input"
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="HAPUS"
                  className="manga-input w-full px-3.5 py-2.5 font-mono text-sm font-bold"
                />
              </div>

              <AutoDismissAlert
                show={Boolean(error)}
                messageKey={error}
                variant="err"
                onDismiss={() => setError('')}
              >
                {error}
              </AutoDismissAlert>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={onClose}
                  className="manga-btn-paper px-4 py-2 text-xs cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={deleting || confirmText.trim().toUpperCase() !== 'HAPUS'}
                  onClick={handleSubmit}
                  className="manga-btn-crimson px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{deleting ? 'Menghapus...' : 'Hapus Permanen'}</span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

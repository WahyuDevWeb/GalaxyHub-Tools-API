import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RefreshCw, X } from 'lucide-react';

const TRIGGER_THRESHOLD = 76;
const MAX_PULL = 112;
const DAMPING = 0.52;

function dismissMobileKeyboard() {
  const active = document.activeElement;
  if (
    active instanceof HTMLInputElement ||
    active instanceof HTMLTextAreaElement ||
    active instanceof HTMLSelectElement ||
    (active instanceof HTMLElement && active.isContentEditable)
  ) {
    active.blur();
  }
}

function hasBlockingOverlayOrScrollableAncestor(target: EventTarget | null): boolean {
  if (document.body.style.overflow === 'hidden') return true;
  if (document.querySelector('[role="dialog"], [aria-modal="true"], [data-gh-splash="true"]')) {
    return true;
  }
  if (!(target instanceof Element)) return false;

  const tag = target.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || target.closest('[contenteditable="true"]')) {
    return true;
  }

  let el: Element | null = target;
  while (el && el !== document.body && el !== document.documentElement) {
    if (el instanceof HTMLElement) {
      const style = window.getComputedStyle(el);
      const canScrollY =
        (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
        el.scrollHeight > el.clientHeight + 2;
      if (canScrollY && el.scrollTop > 0) {
        return true;
      }
    }
    el = el.parentElement;
  }
  return false;
}

export function PullToRefresh() {
  const [pullPx, setPullPx] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const startYRef = useRef<number | null>(null);
  const startXRef = useRef<number | null>(null);
  const pullingRef = useRef(false);
  const pullPxRef = useRef(0);
  const busyRef = useRef(false);

  useEffect(() => {
    busyRef.current = confirmOpen || refreshing;
  }, [confirmOpen, refreshing]);

  useEffect(() => {
    const reset = () => {
      startYRef.current = null;
      startXRef.current = null;
      pullingRef.current = false;
      pullPxRef.current = 0;
      setPullPx(0);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (busyRef.current || e.touches.length !== 1) return;
      if (window.scrollY > 2) return;
      if (hasBlockingOverlayOrScrollableAncestor(e.target)) return;
      startYRef.current = e.touches[0].clientY;
      startXRef.current = e.touches[0].clientX;
      pullingRef.current = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (busyRef.current || startYRef.current === null || startXRef.current === null) return;
      if (e.touches.length !== 1) {
        reset();
        return;
      }
      const dy = e.touches[0].clientY - startYRef.current;
      const dx = e.touches[0].clientX - startXRef.current;

      if (!pullingRef.current) {
        if (window.scrollY > 2 || dy < 8 || Math.abs(dx) > Math.abs(dy) * 0.9) {
          if (dy < -4 || Math.abs(dx) > 12 || window.scrollY > 2) reset();
          return;
        }
        pullingRef.current = true;
        dismissMobileKeyboard();
      }

      if (dy <= 0) {
        pullPxRef.current = 0;
        setPullPx(0);
        return;
      }

      const damped = Math.min(MAX_PULL, Math.round(dy * DAMPING));
      pullPxRef.current = damped;
      setPullPx(damped);

      if (e.cancelable) {
        e.preventDefault();
      }
    };

    const onTouchEnd = () => {
      if (busyRef.current) return;
      if (pullingRef.current && pullPxRef.current >= TRIGGER_THRESHOLD) {
        dismissMobileKeyboard();
        reset();
        setConfirmOpen(true);
        return;
      }
      reset();
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

  const handleConfirmReload = async () => {
    dismissMobileKeyboard();
    setRefreshing(true);
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(
          regs.map((r) =>
            Promise.race([
              r.update().catch(() => {}),
              new Promise((resolve) => window.setTimeout(resolve, 600)),
            ])
          )
        );
      }
    } catch {
      // Proceed with reload even if SW update check fails
    }
    window.setTimeout(() => {
      window.location.reload();
    }, 150);
  };

  const progress = Math.min(1, pullPx / TRIGGER_THRESHOLD);
  const ready = pullPx >= TRIGGER_THRESHOLD;
  const translateY = Math.max(0, pullPx - 44);

  return (
    <>
      {pullPx > 0 && !confirmOpen && !refreshing && (
        <div
          aria-live="polite"
          aria-atomic="true"
          className="fixed top-0 left-0 right-0 z-[110] pointer-events-none flex justify-center"
          style={{
            transform: `translate3d(0, ${translateY}px, 0)`,
            opacity: Math.min(1, progress * 1.15),
          }}
        >
          <div className="mt-2 inline-flex items-center gap-2 px-3.5 py-2 bg-[#FAF8F3] text-[#0A0A0A] border-[2.5px] border-[#0A0A0A] shadow-[4px_4px_0px_#D61F26] font-mono text-[11px] font-bold">
            <RefreshCw
              className="w-3.5 h-3.5 text-[#D61F26] shrink-0"
              style={{ transform: `rotate(${Math.round(progress * 270)}deg)` }}
            />
            <span>{ready ? 'Lepas untuk konfirmasi refresh' : 'Tarik untuk muat ulang'}</span>
          </div>
        </div>
      )}

      <AnimatePresence>
        {confirmOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => {
              if (!refreshing) setConfirmOpen(false);
            }}
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi muat ulang halaman"
            className="fixed inset-0 z-[115] bg-[#0A0A0A]/80 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ type: 'spring', stiffness: 460, damping: 34, mass: 0.72 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm manga-panel bg-[#FAF8F3] overflow-hidden shadow-[8px_8px_0px_#D61F26]"
            >
              <div className="bg-[#0A0A0A] text-[#FAF8F3] px-5 py-3.5 flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 font-display text-base">
                  <RefreshCw className={`w-4 h-4 text-[#FF6B6B] ${refreshing ? 'animate-spin' : ''}`} />
                  <span>Konfirmasi Refresh</span>
                </div>
                {!refreshing && (
                  <button
                    type="button"
                    onClick={() => setConfirmOpen(false)}
                    aria-label="Tutup konfirmasi"
                    className="p-1 text-white/80 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="p-5 space-y-4">
                <p className="text-xs sm:text-sm text-[#35332E] leading-relaxed font-medium">
                  Muat ulang halaman <strong className="text-[#0A0A0A]">GalaxyHub Tools &amp; API</strong> sekarang untuk memperbarui data terbaru?
                </p>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={refreshing}
                    onClick={() => setConfirmOpen(false)}
                    className="manga-btn-paper py-2.5 text-xs cursor-pointer disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={refreshing}
                    onClick={handleConfirmReload}
                    className="manga-btn-crimson py-2.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                    <span>{refreshing ? 'Memuat...' : 'Muat Ulang'}</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

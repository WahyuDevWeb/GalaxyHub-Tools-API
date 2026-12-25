import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';

const TRIGGER_THRESHOLD = 76;
const MAX_PULL = 112;
const DAMPING = 0.52;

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
  const [refreshing, setRefreshing] = useState(false);

  const startYRef = useRef<number | null>(null);
  const startXRef = useRef<number | null>(null);
  const pullingRef = useRef(false);
  const pullPxRef = useRef(0);
  const refreshingRef = useRef(false);

  useEffect(() => {
    const reset = () => {
      startYRef.current = null;
      startXRef.current = null;
      pullingRef.current = false;
      pullPxRef.current = 0;
      setPullPx(0);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (refreshingRef.current || e.touches.length !== 1) return;
      if (window.scrollY > 2) return;
      if (hasBlockingOverlayOrScrollableAncestor(e.target)) return;
      startYRef.current = e.touches[0].clientY;
      startXRef.current = e.touches[0].clientX;
      pullingRef.current = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (refreshingRef.current || startYRef.current === null || startXRef.current === null) return;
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

    const triggerReload = async () => {
      refreshingRef.current = true;
      setRefreshing(true);
      setPullPx(TRIGGER_THRESHOLD);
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
      }, 180);
    };

    const onTouchEnd = () => {
      if (refreshingRef.current) return;
      if (pullingRef.current && pullPxRef.current >= TRIGGER_THRESHOLD) {
        void triggerReload();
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

  if (pullPx <= 0 && !refreshing) return null;

  const progress = Math.min(1, pullPx / TRIGGER_THRESHOLD);
  const ready = pullPx >= TRIGGER_THRESHOLD;
  const translateY = Math.max(0, pullPx - 44);

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed top-0 left-0 right-0 z-[110] pointer-events-none flex justify-center"
      style={{
        transform: `translate3d(0, ${translateY}px, 0)`,
        opacity: refreshing ? 1 : Math.min(1, progress * 1.15),
        transition: pullPx === 0 || refreshing ? 'transform 180ms ease, opacity 180ms ease' : 'none',
      }}
    >
      <div className="mt-2 inline-flex items-center gap-2 px-3.5 py-2 bg-[#FAF8F3] text-[#0A0A0A] border-[2.5px] border-[#0A0A0A] shadow-[4px_4px_0px_#D61F26] font-mono text-[11px] font-bold">
        <RefreshCw
          className={`w-3.5 h-3.5 text-[#D61F26] shrink-0 ${refreshing ? 'animate-spin' : ''}`}
          style={
            refreshing
              ? undefined
              : {
                  transform: `rotate(${Math.round(progress * 270)}deg)`,
                }
          }
        />
        <span>
          {refreshing
            ? 'Memuat ulang...'
            : ready
            ? 'Lepas untuk muat ulang'
            : 'Tarik untuk muat ulang'}
        </span>
      </div>
    </div>
  );
}

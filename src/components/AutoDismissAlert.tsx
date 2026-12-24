import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type AutoDismissAlertVariant = 'ok' | 'err' | 'notice' | 'softOk';

interface AutoDismissAlertProps {
  /** Whether the alert popup is currently visible */
  show: boolean;
  /** Unique string identifying the current message so consecutive messages replay entrance & reset timer */
  messageKey?: string;
  /** Visual variant matching GalaxyHub comic-ink theme */
  variant: AutoDismissAlertVariant;
  /** Message body or rich JSX content */
  children: ReactNode;
  /** Callback invoked when auto-dismiss timer finishes or user clicks close */
  onDismiss: () => void;
  /** Auto-hide duration in milliseconds (default: 4000ms for ok/notice, 5500ms for err) */
  durationMs?: number;
  /** Optional custom icon override */
  icon?: ReactNode;
  /** Accessibility role */
  role?: 'alert' | 'status';
  /** Show close (X) button */
  dismissible?: boolean;
  /** Slightly stronger border/shadow for page-level banners */
  prominent?: boolean;
  /** For dark panel surfaces such as NexaDev API Key box */
  darkSurface?: boolean;
  /** Extra container classes */
  className?: string;
}

const VARIANT_CLASSES: Record<AutoDismissAlertVariant, string> = {
  ok: 'bg-[#0F7B53] text-white',
  err: 'bg-[#D61F26] text-white',
  notice: 'bg-[#FFF9E6] text-[#0A0A0A]',
  softOk: 'bg-[#E9F7F1] text-[#0F7B53]',
};

const BAR_CLASSES: Record<AutoDismissAlertVariant, string> = {
  ok: 'bg-white/75',
  err: 'bg-white/75',
  notice: 'bg-[#0A0A0A]/45',
  softOk: 'bg-[#0F7B53]/65',
};

export function AutoDismissAlert({
  show,
  messageKey,
  variant,
  children,
  onDismiss,
  durationMs,
  icon,
  role,
  dismissible = true,
  prominent = false,
  darkSurface = false,
  className = '',
}: AutoDismissAlertProps) {
  const effectiveDuration = durationMs ?? (variant === 'err' ? 5500 : 4000);
  const [paused, setPaused] = useState(false);

  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const remainingRef = useRef(effectiveDuration);
  const startedAtRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const identityKey = `${variant}:${messageKey ?? ''}`;

  // Reset countdown whenever visibility turns on or message changes
  useEffect(() => {
    if (!show) {
      setPaused(false);
      remainingRef.current = effectiveDuration;
      return;
    }
    remainingRef.current = effectiveDuration;
    setPaused(false);
  }, [show, identityKey, effectiveDuration]);

  // Pauseable auto-dismiss timer
  useEffect(() => {
    if (!show || effectiveDuration <= 0 || paused) return;

    startedAtRef.current = Date.now();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      remainingRef.current = 0;
      onDismissRef.current();
    }, Math.max(50, remainingRef.current));

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      const elapsed = Date.now() - startedAtRef.current;
      remainingRef.current = Math.max(0, remainingRef.current - elapsed);
    };
  }, [show, identityKey, effectiveDuration, paused]);

  const resolvedRole = role ?? (variant === 'err' ? 'alert' : 'status');

  const resolvedIcon =
    icon !== undefined ? (
      icon
    ) : variant === 'ok' || variant === 'softOk' ? (
      <CheckCircle2 className="w-4 h-4 shrink-0" />
    ) : variant === 'err' ? (
      <AlertCircle className="w-4 h-4 shrink-0" />
    ) : (
      <Info className="w-4 h-4 shrink-0" />
    );

  const borderClass = darkSurface
    ? 'border-2 border-white/40'
    : prominent
    ? 'border-[3px] border-[#0A0A0A] shadow-[4px_4px_0px_#0A0A0A]'
    : 'border-2 border-[#0A0A0A] shadow-[3px_3px_0px_#0A0A0A]';

  const closeBtnColor =
    variant === 'notice'
      ? 'text-[#0A0A0A]/65 hover:text-[#0A0A0A]'
      : variant === 'softOk'
      ? 'text-[#0F7B53]/70 hover:text-[#0F7B53]'
      : 'text-white/80 hover:text-white';

  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div
          key={identityKey}
          initial={{ opacity: 0, height: 0, y: -12, scale: 0.94 }}
          animate={{
            opacity: 1,
            height: 'auto',
            y: 0,
            scale: 1,
            transition: {
              type: 'spring',
              stiffness: 420,
              damping: 26,
              height: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
            },
          }}
          exit={{
            opacity: 0,
            height: 0,
            y: -14,
            scale: 0.92,
            transition: {
              duration: 0.34,
              ease: [0.4, 0, 0.2, 1],
              opacity: { duration: 0.24 },
            },
          }}
          style={{ overflow: 'hidden' }}
          className={darkSurface ? '' : prominent ? '-mr-1' : '-mr-[3px]'}
        >
          <div className={darkSurface ? '' : prominent ? 'pb-1 pr-1' : 'pb-[3px] pr-[3px]'}>
            <div
              role={resolvedRole}
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
              onPointerDown={() => setPaused(true)}
              onPointerUp={() => setPaused(false)}
              onPointerCancel={() => setPaused(false)}
              className={`relative overflow-hidden ${borderClass} ${VARIANT_CLASSES[variant]} ${
                prominent ? 'px-4 py-3 text-xs sm:text-sm' : 'px-3.5 py-2.5 text-xs'
              } font-bold leading-relaxed flex items-start justify-between gap-2.5 ${className}`}
            >
              <div className="flex items-start gap-2 min-w-0 flex-1">
                {resolvedIcon && <span className="mt-0.5 shrink-0">{resolvedIcon}</span>}
                <div className="min-w-0 flex-1">{children}</div>
              </div>

              {dismissible && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.82 }}
                  onClick={() => onDismissRef.current()}
                  aria-label="Tutup pemberitahuan"
                  className={`p-0.5 cursor-pointer shrink-0 transition-colors ${closeBtnColor}`}
                >
                  <X className="w-4 h-4" />
                </motion.button>
              )}

              {effectiveDuration > 0 && (
                <span
                  aria-hidden="true"
                  key={`bar:${identityKey}`}
                  style={{
                    animationDuration: `${effectiveDuration}ms`,
                    animationPlayState: paused ? 'paused' : 'running',
                  }}
                  className={`gh-alert-progress pointer-events-none absolute left-0 bottom-0 h-[3px] w-full origin-left ${BAR_CLASSES[variant]}`}
                />
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

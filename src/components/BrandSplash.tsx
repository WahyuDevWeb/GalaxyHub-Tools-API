import { useEffect, useRef, useState } from 'react';

interface BrandSplashProps {
  ready: boolean;
  onFinished: () => void;
}

const TOTAL_DURATION_MS = 10000;
const EXIT_DURATION_MS = 900;
const ENTER_HOLD_MS = TOTAL_DURATION_MS - EXIT_DURATION_MS; // 9100ms smooth 0 -> 100% progress
const BAR_COMPLETE_AT_MS = ENTER_HOLD_MS - 220; // Hits 100% right before curtain parts

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function BrandSplash({ ready, onFinished }: BrandSplashProps) {
  const readyRef = useRef<boolean>(ready);
  const exitStartedRef = useRef<boolean>(false);

  const [progress, setProgress] = useState<number>(0);
  const [phase, setPhase] = useState<'enter' | 'exit'>('enter');

  useEffect(() => {
    readyRef.current = ready;
  }, [ready]);

  // Hard-lock viewport & document scroll while splash overlay is mounted so nothing behind leaks or shifts
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const html = document.documentElement;
    const body = document.body;

    const prev = {
      htmlOverflow: html.style.overflow,
      htmlHeight: html.style.height,
      htmlOverscroll: html.style.overscrollBehavior,
      bodyOverflow: body.style.overflow,
      bodyHeight: body.style.height,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
      bodyTouchAction: body.style.touchAction,
      bodyOverscroll: body.style.overscrollBehavior,
    };

    window.scrollTo(0, 0);
    html.style.overflow = 'hidden';
    html.style.height = '100%';
    html.style.overscrollBehavior = 'none';

    body.style.overflow = 'hidden';
    body.style.height = '100%';
    body.style.position = 'fixed';
    body.style.top = '0';
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    body.style.touchAction = 'none';
    body.style.overscrollBehavior = 'none';

    const preventScroll = (e: Event) => {
      e.preventDefault();
    };

    window.addEventListener('touchmove', preventScroll, { passive: false });
    window.addEventListener('wheel', preventScroll, { passive: false });

    return () => {
      window.removeEventListener('touchmove', preventScroll);
      window.removeEventListener('wheel', preventScroll);

      html.style.overflow = prev.htmlOverflow;
      html.style.height = prev.htmlHeight;
      html.style.overscrollBehavior = prev.htmlOverscroll;

      body.style.overflow = prev.bodyOverflow;
      body.style.height = prev.bodyHeight;
      body.style.position = prev.bodyPosition;
      body.style.top = prev.bodyTop;
      body.style.left = prev.bodyLeft;
      body.style.right = prev.bodyRight;
      body.style.width = prev.bodyWidth;
      body.style.touchAction = prev.bodyTouchAction;
      body.style.overscrollBehavior = prev.bodyOverscroll;
    };
  }, []);

  // Continuous 5-second animation timeline (works reliably even when system reduced-motion is enabled)
  useEffect(() => {
    let rafId = 0;
    let finishTimer = 0;
    let startTime: number | null = null;
    let readyElapsed: number | null = readyRef.current ? 0 : null;

    const tick = (now: number) => {
      if (startTime === null) {
        startTime = now;
      }

      const elapsed = Math.max(0, now - startTime);

      if (readyRef.current && readyElapsed === null) {
        readyElapsed = elapsed;
      }

      if (!exitStartedRef.current) {
        let nextPct: number;

        if (readyRef.current) {
          const finishTarget = Math.max(BAR_COMPLETE_AT_MS, (readyElapsed ?? 0) + 360);
          const linear = Math.min(1, elapsed / finishTarget);
          nextPct = Math.min(100, easeInOutCubic(linear) * 100);
        } else {
          const linear = Math.min(1, elapsed / BAR_COMPLETE_AT_MS);
          nextPct = Math.min(94, easeInOutCubic(linear) * 94);
        }

        setProgress(nextPct);

        if (readyRef.current && elapsed >= ENTER_HOLD_MS && nextPct >= 99.6) {
          setProgress(100);
          exitStartedRef.current = true;
          setPhase('exit');
          finishTimer = window.setTimeout(() => {
            onFinished();
          }, EXIT_DURATION_MS);
          return;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (finishTimer) window.clearTimeout(finishTimer);
    };
  }, [onFinished]);

  const exiting = phase === 'exit';
  const pct = Math.min(100, Math.round(progress));

  const statusText = exiting || pct >= 100
    ? 'Selamat datang'
    : pct < 32
      ? 'Menginisialisasi sistem'
      : pct < 68
        ? 'Menghubungkan jalur API'
        : 'Menyiapkan ruang kerja';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Memuat GalaxyHub"
      data-gh-splash="true"
      className="fixed inset-0 w-full h-full z-[120] overflow-hidden overscroll-none touch-none select-none"
    >
      {/* Upper Obsidian Lacquer Curtain */}
      <div
        className={`gh-splash-curtain-top absolute inset-x-0 top-0 h-1/2 bg-[#070707] ${
          exiting ? 'gh-splash-curtain-top-exit' : ''
        }`}
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_100%,rgba(214,194,155,0.11)_0%,rgba(7,7,7,0)_64%)]" />
        <div
          className={`absolute inset-x-0 bottom-0 h-[1.5px] transition-opacity duration-300 ${
            exiting
              ? 'opacity-100 bg-gradient-to-r from-transparent via-[#E8D5B0] to-transparent shadow-[0_0_16px_rgba(232,213,176,0.55)]'
              : 'opacity-40 bg-gradient-to-r from-transparent via-[#D6C29B]/20 to-transparent'
          }`}
        />
      </div>

      {/* Lower Obsidian Lacquer Curtain */}
      <div
        className={`gh-splash-curtain-bottom absolute inset-x-0 bottom-0 h-1/2 bg-[#070707] ${
          exiting ? 'gh-splash-curtain-bottom-exit' : ''
        }`}
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(214,31,38,0.09)_0%,rgba(7,7,7,0)_60%)]" />
        <div
          className={`absolute inset-x-0 top-0 h-[1.5px] transition-opacity duration-300 ${
            exiting
              ? 'opacity-100 bg-gradient-to-r from-transparent via-[#D6C29B]/85 to-transparent shadow-[0_0_14px_rgba(214,31,38,0.45)]'
              : 'opacity-30 bg-gradient-to-r from-transparent via-[#D6C29B]/15 to-transparent'
          }`}
        />
      </div>

      {/* Center Horizon Split Beam on Curtain Reveal */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 z-20 flex justify-center transition-opacity duration-300 ${
          exiting ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div
          className={`w-full h-[2px] bg-gradient-to-r from-transparent via-[#F7E8C8] to-transparent shadow-[0_0_22px_rgba(232,213,176,0.85)] ${
            exiting ? 'gh-splash-beam-split' : 'scale-x-0'
          }`}
        />
      </div>

      {/* Fine Film Grain & Architectural Champagne Corners */}
      <div
        className={`absolute inset-0 pointer-events-none transition-opacity duration-500 ${
          exiting ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div className="absolute inset-0 gh-splash-grain opacity-[0.045]" />
        <div className="absolute inset-5 sm:inset-8">
          <div className="absolute top-0 left-0 w-6 h-6 border-t border-l border-[#D6C29B]/40" />
          <div className="absolute top-0 right-0 w-6 h-6 border-t border-r border-[#D6C29B]/40" />
          <div className="absolute bottom-0 left-0 w-6 h-6 border-b border-l border-[#D6C29B]/40" />
          <div className="absolute bottom-0 right-0 w-6 h-6 border-b border-r border-[#D6C29B]/40" />
        </div>
      </div>

      {/* Centerpiece Identity Lockup — Lifted cleanly into true optical center */}
      <div className="relative z-10 h-full w-full flex flex-col items-center justify-center px-5 text-center">
        <div
          className={`relative flex flex-col items-center justify-center w-full max-w-md -translate-y-11 sm:-translate-y-8 ${
            exiting ? 'gh-splash-content-exit' : ''
          }`}
        >
          {/* Ambient Concentric Halo Rings Aligned to Centerpiece */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-[43%] -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
          >
            <div className="w-[320px] h-[320px] sm:w-[460px] sm:h-[460px] rounded-full border border-[#D6C29B]/[0.065] gh-splash-ring-breathe" />
            <div className="absolute w-[224px] h-[224px] sm:w-[320px] sm:h-[320px] rounded-full border border-[#D6C29B]/[0.09]" />
          </div>

          {/* Sculpted Monogram Crest */}
          <div className="relative w-[84px] h-[84px] sm:w-[100px] sm:h-[100px] mb-4 flex items-center justify-center">
            <div className="absolute inset-1 rounded-full bg-[radial-gradient(circle,rgba(214,194,155,0.18)_0%,rgba(214,31,38,0.07)_54%,transparent_74%)] blur-xl" />

            <svg
              viewBox="0 0 120 120"
              className="w-full h-full overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="gh-gold-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#F5ECD8" />
                  <stop offset="48%" stopColor="#D6C29B" />
                  <stop offset="100%" stopColor="#9E8760" />
                </linearGradient>
                <linearGradient id="gh-crimson-grad" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#A6141B" />
                  <stop offset="100%" stopColor="#E62B32" />
                </linearGradient>
              </defs>

              <circle
                cx="60"
                cy="60"
                r="54"
                fill="none"
                stroke="url(#gh-gold-grad)"
                strokeOpacity="0.28"
                strokeWidth="0.75"
                strokeDasharray="3 5"
                className="gh-splash-orbit-slow"
              />

              <g className="gh-splash-orbit-reverse">
                <circle
                  cx="60"
                  cy="60"
                  r="47"
                  fill="none"
                  stroke="url(#gh-crimson-grad)"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeDasharray="52 244"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="47"
                  fill="none"
                  stroke="#D6C29B"
                  strokeOpacity="0.35"
                  strokeWidth="0.75"
                  strokeLinecap="round"
                  strokeDasharray="18 278"
                  strokeDashoffset="-148"
                />
              </g>

              <path
                d="M60 19 L98 60 L60 101 L22 60 Z"
                fill="#0D0D0D"
                stroke="url(#gh-gold-grad)"
                strokeWidth="1.25"
                strokeLinejoin="miter"
                className="gh-splash-stroke-draw"
              />

              <path
                d="M60 27 L90 60 L60 93 L30 60 Z"
                fill="none"
                stroke="#D6C29B"
                strokeOpacity="0.22"
                strokeWidth="0.75"
              />

              <path
                d="M68 48 C65 44.5 59.8 43.5 54.8 45.2 C48.4 47.4 44.8 53.5 45.3 60.4 C45.8 68.1 51.6 74.2 59.8 74.5 C66.2 74.7 71.8 70.9 73 64.6 L73 60.5 L60.5 60.5"
                fill="none"
                stroke="url(#gh-gold-grad)"
                strokeWidth="3.2"
                strokeLinecap="square"
                strokeLinejoin="miter"
                className="gh-splash-monogram-draw"
              />

              <rect
                x="71.5"
                y="71.5"
                width="6.5"
                height="6.5"
                fill="#D61F26"
                stroke="#070707"
                strokeWidth="1"
                className="gh-splash-seal-pop"
              />
            </svg>
          </div>

          {/* Masked Display Wordmark with Champagne Foil Sheen */}
          <div className="overflow-hidden">
            <h1 className="font-display text-[clamp(2rem,7.2vw,3.3rem)] leading-[1.08] tracking-[0.06em] gh-splash-foil-text gh-splash-wordmark-rise">
              GALAXYHUB
            </h1>
          </div>

          {/* Expanding Hairline Rule with Center Vermilion Diamond */}
          <div className="relative mt-3 mb-2.5 w-48 sm:w-64 flex items-center justify-center">
            <div className="w-full h-px bg-gradient-to-r from-transparent via-[#D6C29B]/55 to-transparent gh-splash-rule-expand origin-center" />
            <span className="absolute w-1.5 h-1.5 bg-[#D61F26] rotate-45 gh-splash-seal-pop" />
          </div>

          {/* Single-line Editorial Subtitle */}
          <p className="text-[12px] sm:text-[13px] font-medium tracking-[0.18em] text-[#C8C1B4]/85 whitespace-nowrap gh-splash-fade-up">
            Tools &amp; REST API <span className="mx-1.5 text-[#D6C29B]/50">·</span> Wahyu Ramadhan
          </p>

          {/* Silky 60fps Calibrated Progress Bar */}
          <div className="mt-6 w-60 sm:w-72 flex flex-col items-center gap-2.5 gh-splash-fade-up-late">
            <div className="relative w-full h-[3px] bg-white/[0.12] overflow-hidden rounded-full">
              <div
                className="absolute inset-0 origin-left bg-gradient-to-r from-[#D61F26] via-[#D6C29B] to-[#FFFDF7] will-change-transform shadow-[0_0_10px_rgba(232,213,176,0.45)]"
                style={{ transform: `scaleX(${Math.max(0.015, progress / 100)})` }}
              />
            </div>

            <div className="flex items-center justify-center gap-2 font-mono text-[11px] tracking-[0.09em] text-[#A49D91] whitespace-nowrap tabular-nums">
              <span>{statusText}</span>
              <span aria-hidden="true" className="text-[#D6C29B]/45">·</span>
              <span className="text-[#E8D5B0]">{pct}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Quiet Footer Copyright Mark */}
      <div
        className={`absolute inset-x-0 bottom-6 sm:bottom-8 flex justify-center pointer-events-none transition-opacity duration-400 ${
          exiting ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <span className="font-mono text-[10px] tracking-[0.26em] text-[#D6C29B]/35">
          © GALAXYHUB
        </span>
      </div>
    </div>
  );
}

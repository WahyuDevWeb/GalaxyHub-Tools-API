import { useEffect, useRef, useState } from 'react';

interface BrandSplashProps {
  ready: boolean;
  onFinished: () => void;
}

const MIN_VISIBLE_MS = 1050;
const EXIT_DURATION_MS = 680;

export function BrandSplash({ ready, onFinished }: BrandSplashProps) {
  const mountedAtRef = useRef<number>(Date.now());
  const [phase, setPhase] = useState<'enter' | 'exit'>('enter');
  const [statusLabel, setStatusLabel] = useState('Menyiapkan ruang kerja');

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (!ready) return;

    const elapsed = Date.now() - mountedAtRef.current;
    const waitMs = prefersReduced ? 180 : Math.max(0, MIN_VISIBLE_MS - elapsed);

    const startExitTimer = window.setTimeout(() => {
      setStatusLabel('Selamat datang');
      setPhase('exit');
    }, waitMs);

    const finishTimer = window.setTimeout(
      () => {
        onFinished();
      },
      waitMs + (prefersReduced ? 220 : EXIT_DURATION_MS)
    );

    return () => {
      window.clearTimeout(startExitTimer);
      window.clearTimeout(finishTimer);
    };
  }, [ready, onFinished]);

  const exiting = phase === 'exit';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Memuat GalaxyHub"
      className={`fixed inset-0 z-[120] overflow-hidden select-none ${
        exiting ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
    >
      {/* Split obsidian lacquer curtain — parts gracefully on reveal */}
      <div
        className={`gh-splash-curtain-top absolute inset-x-0 top-0 h-1/2 bg-[#070707] ${
          exiting ? 'gh-splash-curtain-top-exit' : ''
        }`}
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_100%,rgba(214,194,155,0.09)_0%,rgba(7,7,7,0)_62%)]" />
        <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#D6C29B]/20 to-transparent" />
      </div>

      <div
        className={`gh-splash-curtain-bottom absolute inset-x-0 bottom-0 h-1/2 bg-[#070707] ${
          exiting ? 'gh-splash-curtain-bottom-exit' : ''
        }`}
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(214,31,38,0.08)_0%,rgba(7,7,7,0)_58%)]" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D6C29B]/15 to-transparent" />
      </div>

      {/* Subtle architectural vignette & micro-grain surface */}
      <div
        className={`absolute inset-0 transition-opacity duration-500 ${
          exiting ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div className="absolute inset-0 gh-splash-grain opacity-[0.045]" />

        {/* Architectural hairline frame with champagne print-registration corners */}
        <div className="absolute inset-5 sm:inset-8 pointer-events-none">
          <div className="absolute top-0 left-0 w-6 h-6 border-t border-l border-[#D6C29B]/40" />
          <div className="absolute top-0 right-0 w-6 h-6 border-t border-r border-[#D6C29B]/40" />
          <div className="absolute bottom-0 left-0 w-6 h-6 border-b border-l border-[#D6C29B]/40" />
          <div className="absolute bottom-0 right-0 w-6 h-6 border-b border-r border-[#D6C29B]/40" />
        </div>

        {/* Fine ambient concentric rings behind the emblem */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-[340px] h-[340px] sm:w-[480px] sm:h-[480px] rounded-full border border-[#D6C29B]/[0.06] gh-splash-ring-breathe" />
          <div className="absolute w-[240px] h-[240px] sm:w-[330px] sm:h-[330px] rounded-full border border-[#D6C29B]/[0.08]" />
        </div>
      </div>

      {/* Centerpiece identity lockup */}
      <div
        className={`relative z-10 h-full w-full flex flex-col items-center justify-center px-6 text-center transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          exiting ? 'opacity-0 scale-[1.04] -translate-y-2' : 'opacity-100 scale-100 translate-y-0'
        }`}
      >
        {/* Sculpted monogram crest */}
        <div className="relative w-24 h-24 sm:w-28 sm:h-28 mb-7 flex items-center justify-center">
          {/* Outer warm ambient glow — restrained luxury luster */}
          <div className="absolute inset-2 rounded-full bg-[radial-gradient(circle,rgba(214,194,155,0.16)_0%,rgba(214,31,38,0.06)_52%,transparent_72%)] blur-xl" />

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

            {/* Calibrated outer orbital ring */}
            <circle
              cx="60"
              cy="60"
              r="54"
              fill="none"
              stroke="url(#gh-gold-grad)"
              strokeOpacity="0.28"
              strokeWidth="0.75"
              strokeDasharray="3 5"
              className="gh-splash-orbit-slow origin-center"
            />

            {/* Counter-rotating precision arc */}
            <g className="gh-splash-orbit-reverse origin-center">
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

            {/* Architectural chamfered diamond frame */}
            <path
              d="M60 19 L98 60 L60 101 L22 60 Z"
              fill="#0D0D0D"
              stroke="url(#gh-gold-grad)"
              strokeWidth="1.25"
              strokeLinejoin="miter"
              className="gh-splash-stroke-draw"
            />

            {/* Inner hairline frame */}
            <path
              d="M60 27 L90 60 L60 93 L30 60 Z"
              fill="none"
              stroke="#D6C29B"
              strokeOpacity="0.22"
              strokeWidth="0.75"
            />

            {/* Monolith sculpted "G" mark */}
            <path
              d="M68 48 C65 44.5 59.8 43.5 54.8 45.2 C48.4 47.4 44.8 53.5 45.3 60.4 C45.8 68.1 51.6 74.2 59.8 74.5 C66.2 74.7 71.8 70.9 73 64.6 L73 60.5 L60.5 60.5"
              fill="none"
              stroke="url(#gh-gold-grad)"
              strokeWidth="3.2"
              strokeLinecap="square"
              strokeLinejoin="miter"
              className="gh-splash-monogram-draw"
            />

            {/* Signature vermilion lacquer Hanko seal accent */}
            <rect
              x="71.5"
              y="71.5"
              width="6.5"
              height="6.5"
              fill="#D61F26"
              stroke="#070707"
              strokeWidth="1"
              className="gh-splash-seal-pop origin-center"
            />
          </svg>
        </div>

        {/* Masked display wordmark with metallic champagne foil sheen */}
        <div className="overflow-hidden">
          <h1 className="font-display text-[clamp(2rem,7.2vw,3.35rem)] leading-[1.08] tracking-[0.06em] gh-splash-foil-text gh-splash-wordmark-rise">
            GALAXYHUB
          </h1>
        </div>

        {/* Expanding hairline rule with center diamond node */}
        <div className="relative mt-4 mb-3.5 w-48 sm:w-64 flex items-center justify-center">
          <div className="w-full h-px bg-gradient-to-r from-transparent via-[#D6C29B]/55 to-transparent gh-splash-rule-expand origin-center" />
          <span className="absolute w-1.5 h-1.5 bg-[#D61F26] rotate-45 gh-splash-seal-pop" />
        </div>

        {/* Unboxed editorial subtitle */}
        <p className="text-[12px] sm:text-[13px] font-medium tracking-[0.22em] text-[#C8C1B4]/85 gh-splash-fade-up">
          Tools &amp; REST API <span className="mx-1.5 text-[#D6C29B]/50">·</span> Wahyu Ramadhan
        </p>

        {/* Razor-thin calibrated progress rail */}
        <div className="mt-10 w-44 sm:w-56 flex flex-col items-center gap-3 gh-splash-fade-up-late">
          <div className="relative w-full h-[1.5px] bg-white/[0.10] overflow-hidden">
            {ready ? (
              <div className="absolute inset-0 bg-gradient-to-r from-[#D61F26] via-[#E8D5B0] to-[#F7F3EA] gh-splash-rail-complete origin-left" />
            ) : (
              <div className="absolute inset-y-0 w-2/5 bg-gradient-to-r from-transparent via-[#E8D5B0] to-[#D61F26] gh-splash-rail-indeterminate" />
            )}
          </div>
          <span className="font-mono text-[11px] tracking-[0.14em] text-[#9E978B] transition-opacity duration-300 tabular-nums">
            {statusLabel}
          </span>
        </div>
      </div>

      {/* Quiet restrained footer mark */}
      <div
        className={`absolute inset-x-0 bottom-7 sm:bottom-9 flex justify-center transition-opacity duration-300 ${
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

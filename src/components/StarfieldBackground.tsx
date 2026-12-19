import { useEffect, useRef, useState } from 'react';
import { ASSETS } from '../data/developer';

interface StarfieldBackgroundProps {
  customWallpaperUrl?: string;
}

export function StarfieldBackground({ customWallpaperUrl }: StarfieldBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const activeUrl = customWallpaperUrl && /^https?:\/\//i.test(customWallpaperUrl) && !imgFailed
    ? customWallpaperUrl
    : ASSETS.galaxyWallpaper;

  useEffect(() => {
    setImgFailed(false);
  }, [customWallpaperUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const stars = Array.from({ length: 48 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 1.4 + 0.4,
      vx: (Math.random() - 0.5) * 0.14,
      vy: -Math.random() * 0.18 - 0.04,
      alpha: Math.random() * 0.55 + 0.25,
      hue: Math.random() > 0.45 ? '185, 244, 255' : '196, 181, 253',
    }));

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const tick = () => {
      ctx.clearRect(0, 0, width, height);
      for (const s of stars) {
        s.x += s.vx;
        s.y += s.vy;
        if (s.y < -4) {
          s.y = height + 4;
          s.x = Math.random() * width;
        }
        if (s.x < -4) s.x = width + 4;
        if (s.x > width + 4) s.x = -4;

        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${s.hue}, ${s.alpha})`;
        ctx.fill();
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none bg-[#050712]">
      {/* Galaxy Wallpaper Layer with smooth subtle drift */}
      <img
        src={activeUrl}
        alt="Neon Galaxy background wallpaper"
        referrerPolicy="no-referrer"
        onError={() => {
          if (customWallpaperUrl) setImgFailed(true);
        }}
        className="w-full h-full object-cover animate-slow-drift opacity-75"
      />

      {/* Ambient nebula light blooms (compositor-only opacity/transform) */}
      <div
        className="absolute -top-32 -left-24 w-[42rem] h-[42rem] rounded-full animate-nebula-glow"
        style={{
          background: 'radial-gradient(circle, rgba(34,211,238,0.18) 0%, rgba(34,211,238,0) 68%)',
        }}
      />
      <div
        className="absolute bottom-0 right-0 w-[48rem] h-[48rem] rounded-full animate-nebula-glow"
        style={{
          background: 'radial-gradient(circle, rgba(139,92,246,0.22) 0%, rgba(139,92,246,0) 68%)',
          animationDelay: '4s',
        }}
      />

      {/* Contrast scrim ensuring crisp >= 4.5:1 legibility across all surfaces */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(5,7,18,0.68) 0%, rgba(5,7,18,0.72) 48%, rgba(5,7,18,0.88) 100%)',
        }}
      />

      {/* Floating starlight dust canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 opacity-80" />
    </div>
  );
}

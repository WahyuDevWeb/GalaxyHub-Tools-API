import { useEffect, useRef } from 'react';

/**
 * Authentic Japanese Manga screentone (ami-ten) & subtle diagonal speedline background canvas.
 * Pure Sumi-e ink on crisp tankobon newsprint paper (#FAF8F3) — lightweight, zero delay, zero pop-comic colors.
 */
export function VideoBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);

    const onResize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    const lines = Array.from({ length: 22 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      speed: Math.random() * 0.5 + 0.18,
      len: Math.random() * 170 + 70,
      thick: Math.random() * 1.1 + 0.4,
      alpha: Math.random() * 0.08 + 0.03,
    }));

    const renderFrame = (time: number) => {
      // Crisp tankobon newsprint paper base
      ctx.fillStyle = '#FAF8F3';
      ctx.fillRect(0, 0, w, h);

      // Subtle drifting screentone halftone dot grid
      const spacing = 22;
      const offsetX = reduced ? 0 : (time * 0.008) % spacing;
      const offsetY = reduced ? 0 : (time * 0.005) % spacing;

      for (let gx = -spacing + offsetX; gx < w + spacing; gx += spacing) {
        for (let gy = -spacing + offsetY; gy < h + spacing; gy += spacing) {
          const edge = Math.min(gx / w, (w - gx) / w, gy / h, (h - gy) / h);
          const tone = Math.max(0.18, 1 - edge * 2.2);
          ctx.beginPath();
          ctx.arc(gx, gy, 0.8 + tone * 0.9, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(10, 10, 10, ${(0.04 + tone * 0.07).toFixed(3)})`;
          ctx.fill();
        }
      }

      // Delicate diagonal Japanese manga speedlines (kōka-sen)
      for (const l of lines) {
        if (!reduced) {
          l.x += l.speed * 1.1;
          l.y -= l.speed * 0.6;
          if (l.x - l.len > w || l.y + l.len < 0) {
            l.x = -l.len - Math.random() * 140;
            l.y = Math.random() * (h + 220);
          }
        }
        ctx.strokeStyle = `rgba(10, 10, 10, ${l.alpha.toFixed(3)})`;
        ctx.lineWidth = l.thick;
        ctx.beginPath();
        ctx.moveTo(l.x, l.y);
        ctx.lineTo(l.x + l.len, l.y - l.len * 0.54);
        ctx.stroke();
      }

      // Print registration corner crop marks (authentic Japanese manga page bleed guides)
      ctx.strokeStyle = 'rgba(10, 10, 10, 0.14)';
      ctx.lineWidth = 1;
      const pad = 16;
      const tick = 18;
      // Top-left
      ctx.beginPath();
      ctx.moveTo(pad, pad + tick);
      ctx.lineTo(pad, pad);
      ctx.lineTo(pad + tick, pad);
      // Top-right
      ctx.moveTo(w - pad - tick, pad);
      ctx.lineTo(w - pad, pad);
      ctx.lineTo(w - pad, pad + tick);
      // Bottom-left
      ctx.moveTo(pad, h - pad - tick);
      ctx.lineTo(pad, h - pad);
      ctx.lineTo(pad + tick, h - pad);
      // Bottom-right
      ctx.moveTo(w - pad - tick, h - pad);
      ctx.lineTo(w - pad, h - pad);
      ctx.lineTo(w - pad, h - pad - tick);
      ctx.stroke();

      if (!reduced) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return (
    <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none bg-[#FAF8F3]">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}

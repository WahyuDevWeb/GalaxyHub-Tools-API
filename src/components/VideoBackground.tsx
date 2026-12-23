import { memo, useEffect, useRef } from 'react';

/**
 * Authentic Japanese Manga screentone (ami-ten) & subtle diagonal speedline background canvas.
 * Optimized for 120fps: pre-renders the halftone dot field onto an offscreen buffer once per resize
 * so each animation frame performs 1 GPU blit + 16 light diagonal speedlines with delta-time pacing.
 */
function VideoBackgroundImpl() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let w = 0;
    let h = 0;

    // Cached offscreen buffer holding newsprint paper + halftone dot vignette + crop marks
    const staticBuffer = document.createElement('canvas');
    const staticCtx = staticBuffer.getContext('2d', { alpha: false });

    const lines = Array.from({ length: 16 }, (_, i) => ({
      x: ((i * 97) % 1000) / 1000,
      y: ((i * 173) % 1000) / 1000,
      speed: 22 + (i % 5) * 9, // px per second (refresh-rate independent)
      len: 85 + (i % 4) * 38,
      thick: 0.55 + (i % 3) * 0.28,
      alpha: 0.035 + (i % 4) * 0.015,
    }));

    let lineCoords = lines.map((l) => ({
      ...l,
      px: l.x * (window.innerWidth || 1200),
      py: l.y * (window.innerHeight || 800),
    }));

    const buildStaticLayer = () => {
      w = Math.max(1, window.innerWidth);
      h = Math.max(1, window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      staticBuffer.width = canvas.width;
      staticBuffer.height = canvas.height;
      if (!staticCtx) return;

      staticCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      staticCtx.fillStyle = '#FAF8F3';
      staticCtx.fillRect(0, 0, w, h);

      // Screentone dot grid rendered once per resize
      const spacing = 22;
      for (let gx = 10; gx < w; gx += spacing) {
        for (let gy = 10; gy < h; gy += spacing) {
          const edge = Math.min(gx / w, (w - gx) / w, gy / h, (h - gy) / h);
          const tone = Math.max(0.18, 1 - edge * 2.2);
          staticCtx.beginPath();
          staticCtx.arc(gx, gy, 0.8 + tone * 0.85, 0, Math.PI * 2);
          staticCtx.fillStyle = `rgba(10, 10, 10, ${(0.04 + tone * 0.065).toFixed(3)})`;
          staticCtx.fill();
        }
      }

      // Print registration corner crop marks
      staticCtx.strokeStyle = 'rgba(10, 10, 10, 0.14)';
      staticCtx.lineWidth = 1;
      const pad = 16;
      const tick = 18;
      staticCtx.beginPath();
      staticCtx.moveTo(pad, pad + tick);
      staticCtx.lineTo(pad, pad);
      staticCtx.lineTo(pad + tick, pad);
      staticCtx.moveTo(w - pad - tick, pad);
      staticCtx.lineTo(w - pad, pad);
      staticCtx.lineTo(w - pad, pad + tick);
      staticCtx.moveTo(pad, h - pad - tick);
      staticCtx.lineTo(pad, h - pad);
      staticCtx.lineTo(pad + tick, h - pad);
      staticCtx.moveTo(w - pad - tick, h - pad);
      staticCtx.lineTo(w - pad, h - pad);
      staticCtx.lineTo(w - pad, h - pad - tick);
      staticCtx.stroke();
    };

    buildStaticLayer();

    let resizeRaf = 0;
    const onResize = () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        buildStaticLayer();
        if (reduced) renderFrame(performance.now());
      });
    };
    window.addEventListener('resize', onResize, { passive: true });

    let lastTime = performance.now();

    const renderFrame = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Single fast blit of static screentone background
      ctx.drawImage(staticBuffer, 0, 0, w, h);

      // Subtle diagonal Japanese manga speedlines synced cleanly across 60/90/120Hz displays
      for (const l of lineCoords) {
        if (!reduced) {
          l.px += l.speed * 1.1 * dt;
          l.py -= l.speed * 0.6 * dt;
          if (l.px - l.len > w || l.py + l.len < 0) {
            l.px = -l.len - Math.random() * 120;
            l.py = Math.random() * (h + 200);
          }
        }
        ctx.strokeStyle = `rgba(10, 10, 10, ${l.alpha.toFixed(3)})`;
        ctx.lineWidth = l.thick;
        ctx.beginPath();
        ctx.moveTo(l.px, l.py);
        ctx.lineTo(l.px + l.len, l.py - l.len * 0.54);
        ctx.stroke();
      }

      if (!reduced) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none bg-[#FAF8F3]"
      style={{ contain: 'strict', transform: 'translate3d(0,0,0)' }}
    >
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}

export const VideoBackground = memo(VideoBackgroundImpl);

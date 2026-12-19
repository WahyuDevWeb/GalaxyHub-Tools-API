import { useEffect, useRef, useState } from 'react';
import { ASSETS } from '../data/developer';

interface VideoBackgroundProps {
  videoUrl?: string;
}

/**
 * Mandatory MP4 Video Background engine.
 * Plays an auto-looping muted MP4 stream (user URL, uploaded local MP4 blob, or /bg.mp4).
 * When no MP4 source is reachable yet, falls back to a live animated kinetic comic canvas (never a static image).
 */
export function VideoBackground({ videoUrl }: VideoBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  const activeSrc = (videoUrl && videoUrl.trim()) || ASSETS.defaultVideoBg;

  useEffect(() => {
    setVideoReady(false);
    setVideoFailed(false);
    if (videoRef.current) {
      videoRef.current.load();
    }
  }, [activeSrc]);

  // Kinetic comic halftone + diagonal speedline motion canvas fallback (when MP4 isn't loaded yet)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || videoReady) return;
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

    const blocks = Array.from({ length: 18 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      speed: Math.random() * 0.65 + 0.25,
      len: Math.random() * 140 + 60,
      thick: Math.random() * 2 + 1,
      color: Math.random() > 0.72 ? 'rgba(255,201,60,0.16)' : Math.random() > 0.5 ? 'rgba(45,107,255,0.14)' : 'rgba(246,239,226,0.06)',
    }));

    const renderFrame = (time: number) => {
      ctx.fillStyle = '#0D0E14';
      ctx.fillRect(0, 0, w, h);

      // Bold subtle halftone grid wave
      const spacing = 36;
      const offsetX = reduced ? 0 : (time * 0.014) % spacing;
      const offsetY = reduced ? 0 : (time * 0.009) % spacing;

      for (let gx = -spacing + offsetX; gx < w + spacing; gx += spacing) {
        for (let gy = -spacing + offsetY; gy < h + spacing; gy += spacing) {
          const dist = Math.hypot(gx - w * 0.5, gy - h * 0.45);
          const pulse = reduced ? 1 : Math.sin(dist * 0.007 - time * 0.0018) * 0.5 + 0.5;
          const r = 1.2 + pulse * 1.9;
          ctx.beginPath();
          ctx.arc(gx, gy, r, 0, Math.PI * 2);
          ctx.fillStyle = pulse > 0.78 ? 'rgba(255, 201, 60, 0.14)' : 'rgba(246, 239, 226, 0.055)';
          ctx.fill();
        }
      }

      // Diagonal manga/comic speed lines moving smoothly
      for (const b of blocks) {
        if (!reduced) {
          b.x += b.speed * 1.6;
          b.y -= b.speed * 0.9;
          if (b.x - b.len > w || b.y + b.len < 0) {
            b.x = -b.len - Math.random() * 120;
            b.y = Math.random() * (h + 200);
          }
        }
        ctx.strokeStyle = b.color;
        ctx.lineWidth = b.thick;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x + b.len, b.y - b.len * 0.56);
        ctx.stroke();
      }

      // Crisp geometric corner frame ticks (graphic print registration marks)
      ctx.strokeStyle = 'rgba(255, 201, 60, 0.12)';
      ctx.lineWidth = 2;
      ctx.strokeRect(18, 18, w - 36, h - 36);

      if (!reduced) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [videoReady]);

  return (
    <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none bg-[#0D0E14]">
      {/* Dynamic kinetic comic canvas active until MP4 stream begins playing */}
      {!videoReady && (
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
      )}

      {/* Mandatory HTML5 MP4 Video Background */}
      {!videoFailed && (
        <video
          ref={videoRef}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          onCanPlay={() => setVideoReady(true)}
          onError={() => {
            setVideoReady(false);
            setVideoFailed(true);
          }}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
            videoReady ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <source src={activeSrc} type="video/mp4" />
        </video>
      )}

      {/* Subtle calibrated ink contrast scrim so comic panels & text remain razor sharp */}
      <div
        className="absolute inset-0"
        style={{
          background: videoReady
            ? 'linear-gradient(180deg, rgba(11,11,16,0.48) 0%, rgba(11,11,16,0.56) 55%, rgba(11,11,16,0.72) 100%)'
            : 'linear-gradient(180deg, rgba(11,11,16,0.12) 0%, rgba(11,11,16,0.32) 100%)',
        }}
      />
    </div>
  );
}

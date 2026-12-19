import { useState } from 'react';
import { ExternalLink, Image as ImageIcon, Mail, PlaySquare, Send, Video } from 'lucide-react';
import { ASSETS, DEVELOPER, SOCIAL_LINKS } from '../data/developer';

interface AboutDeveloperSectionProps {
  wallpaperUrl: string;
  onSaveWallpaper: (url: string) => void;
}

export function AboutDeveloperSection({ wallpaperUrl, onSaveWallpaper }: AboutDeveloperSectionProps) {
  const [draftUrl, setDraftUrl] = useState(wallpaperUrl);
  const [savedToast, setSavedToast] = useState(false);

  const iconFor = (id: string) => {
    switch (id) {
      case 'email':
        return <Mail className="w-4 h-4 text-cyan-300" />;
      case 'telegram':
        return <Send className="w-4 h-4 text-sky-300" />;
      case 'tiktok':
        return <Video className="w-4 h-4 text-violet-300" />;
      default:
        return <PlaySquare className="w-4 h-4 text-rose-300" />;
    }
  };

  const handleApplyWallpaper = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveWallpaper(draftUrl.trim());
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1800);
  };

  return (
    <div className="space-y-8">
      <div className="glass-panel rounded-3xl p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-4 flex flex-col items-center lg:items-start gap-4">
          <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-3xl overflow-hidden border border-cyan-400/25 shadow-2xl">
            <img
              src={ASSETS.developerAvatar}
              alt={DEVELOPER.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="text-center lg:text-left">
            <h2 className="font-display text-2xl font-semibold text-white">{DEVELOPER.name}</h2>
            <p className="text-sm text-cyan-300 mt-0.5">{DEVELOPER.role}</p>
            <p className="text-xs text-slate-400 mt-1">{DEVELOPER.location}</p>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-6">
          <div className="space-y-2">
            <h3 className="font-display text-xl font-semibold text-white">Tentang Pembuat Website</h3>
            <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
              {DEVELOPER.bio} GalaxyHub dirancang agar tetap cepat dijalankan lewat GitHub dan Vercel, bebas dari delay berlebihan, serta mudah dipakai untuk kebutuhan harian maupun integrasi REST API.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SOCIAL_LINKS.map((link) => (
              <a
                key={link.id}
                href={link.href}
                target={link.id === 'email' ? undefined : '_blank'}
                rel={link.id === 'email' ? undefined : 'noopener noreferrer'}
                className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800/80 hover:border-cyan-400/40 transition-colors flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-slate-900/90 flex items-center justify-center shrink-0">
                    {iconFor(link.id)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs text-slate-400">{link.label}</div>
                    <div className="text-sm font-medium text-white truncate">{link.value}</div>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-slate-500 group-hover:text-cyan-300 shrink-0 transition-colors" />
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Wallpaper Customization Panel referencing user's Pinterest link */}
      <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2.5">
          <ImageIcon className="w-4 h-4 text-cyan-300" />
          <h3 className="font-display text-lg font-semibold text-white">Personalisasi Wallpaper Galaksi</h3>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
          Background bawaan menggunakan artwork Neon Galaxy resolusi tinggi yang teroptimasi agar tampil instan tanpa hambatan CORS. Anda juga dapat menempel tautan gambar langsung (misalnya format <code className="font-mono text-slate-300">https://i.pinimg.com/...</code>) dari pin referensi{' '}
          <a
            href={DEVELOPER.pinterestRef}
            target="_blank"
            rel="noopener noreferrer"
            className="text-cyan-300 hover:underline"
          >
            Pinterest ini
          </a>
          .
        </p>
        <form onSubmit={handleApplyWallpaper} className="flex flex-col sm:flex-row gap-3">
          <input
            type="url"
            value={draftUrl}
            onChange={(e) => setDraftUrl(e.target.value)}
            placeholder="Tempel URL gambar langsung (https://i.pinimg.com/...)"
            className="glass-input flex-1 rounded-xl px-4 py-2.5 text-sm"
          />
          <button type="submit" className="neon-cta px-5 py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer shrink-0">
            {savedToast ? 'Tersimpan' : 'Terapkan'}
          </button>
          {wallpaperUrl && (
            <button
              type="button"
              onClick={() => {
                setDraftUrl('');
                onSaveWallpaper('');
              }}
              className="px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 cursor-pointer shrink-0"
            >
              Reset Default
            </button>
          )}
        </form>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { ExternalLink, Github, Mail, PlaySquare, Send, Video } from 'lucide-react';
import { ASSETS, DEVELOPER, SOCIAL_LINKS } from '../data/developer';

function BlueVerifiedBadge() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-4 h-4 shrink-0 inline-block"
      aria-label="Akun terverifikasi"
      role="img"
    >
      <circle cx="12" cy="12" r="10.5" fill="#1D9BF0" />
      <path
        d="M9.7 15.9L6.4 12.6L7.8 11.2L9.7 13.1L16.2 6.6L17.6 8L9.7 15.9Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function AboutDeveloperSection() {
  const [avatarSrc, setAvatarSrc] = useState(ASSETS.developerAvatar);

  const iconFor = (id: string) => {
    switch (id) {
      case 'email':
        return <Mail className="w-4 h-4" />;
      case 'telegram':
        return <Send className="w-4 h-4" />;
      case 'tiktok':
        return <Video className="w-4 h-4" />;
      case 'github':
        return <Github className="w-4 h-4" />;
      default:
        return <PlaySquare className="w-4 h-4" />;
    }
  };

  return (
    <div className="space-y-8">
      {/* Authentic Manga Author Bio Page */}
      <div className="manga-panel screentone-light p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-4 flex flex-col items-center lg:items-start gap-4">
          <div className="w-40 h-40 sm:w-48 sm:h-48 overflow-hidden border-[3px] border-[#0A0A0A] shadow-[6px_6px_0px_#0A0A0A] bg-[#ECEAE3]">
            <img
              src={avatarSrc}
              alt={DEVELOPER.name}
              referrerPolicy="no-referrer"
              onError={() => {
                if (avatarSrc !== ASSETS.developerAvatarFallback) {
                  setAvatarSrc(ASSETS.developerAvatarFallback);
                }
              }}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="text-center lg:text-left space-y-1">
            <h2 className="font-display text-2xl sm:text-3xl text-[#0A0A0A] leading-tight">
              {DEVELOPER.name}
            </h2>
            <div className="flex items-center justify-center lg:justify-start gap-1.5 font-mono text-sm font-bold text-[#0A0A0A]">
              <span>@WahyuDevWeb</span>
              <BlueVerifiedBadge />
            </div>
            <p className="text-xs font-semibold text-[#52504A] pt-1">
              {DEVELOPER.role} · {DEVELOPER.location}
            </p>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-6">
          <div className="space-y-2.5 bg-[#FFFFFF] border-2 border-[#0A0A0A] p-5 sm:p-6 shadow-[4px_4px_0px_#0A0A0A]">
            <div className="inline-block manga-stamp px-2.5 py-0.5 text-[11px]">
              PROFIL PEMBUAT
            </div>
            <h3 className="font-display text-xl sm:text-2xl text-[#0A0A0A] leading-snug">
              Dibangun Langsung untuk Kecepatan &amp; Karakter Asli
            </h3>
            <p className="text-sm text-[#35332E] leading-relaxed max-w-2xl font-medium">
              {DEVELOPER.bio} GalaxyHub dirancang dengan estetika halaman manga Jepang hitam-putih yang tajam, ringan dijalankan lewat GitHub &amp; Vercel, dan langsung siap dipakai setiap hari.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {SOCIAL_LINKS.map((link) => (
              <a
                key={link.id}
                href={link.href}
                target={link.id === 'email' ? undefined : '_blank'}
                rel={link.id === 'email' ? undefined : 'noopener noreferrer'}
                className="p-4 bg-[#FFFFFF] border-2 border-[#0A0A0A] shadow-[4px_4px_0px_#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#FAF8F3] hover:shadow-[5px_5px_0px_#D61F26] transition-all flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 bg-[#ECEAE3] text-[#0A0A0A] group-hover:bg-[#D61F26] group-hover:text-white border-2 border-[#0A0A0A] flex items-center justify-center shrink-0 transition-colors">
                    {iconFor(link.id)}
                  </div>
                  <div className="min-w-0">
                    <div className="font-mono text-[11px] font-bold text-[#52504A] group-hover:text-[#D6D3C9]">
                      {link.label.toUpperCase()}
                    </div>
                    <div className="text-sm font-bold truncate">{link.value}</div>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 shrink-0" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

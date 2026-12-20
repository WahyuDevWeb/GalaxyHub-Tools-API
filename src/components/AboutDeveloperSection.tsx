import { useState } from 'react';
import {
  ArrowUpRight,
  ExternalLink,
  Github,
  Mail,
  MessageCircle,
  PlaySquare,
  Send,
  Video,
} from 'lucide-react';
import { ASSETS, DEVELOPER, SOCIAL_LINKS } from '../data/developer';
import { TOOLS_CATALOG } from '../data/toolsCatalog';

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

const CAPABILITIES = [
  {
    index: '01',
    title: 'REST API Terbuka & Ringan',
    desc: `${TOOLS_CATALOG.length} endpoint gratis untuk AI, Downloader, Anime/Komik, Canvas, Tools, Islami, Search, Berita, Info, Random, dan Uploader — langsung pakai tanpa key berbayar.`,
  },
  {
    index: '02',
    title: 'Pustaka Snippet Terpadu',
    desc: 'Menggabungkan ratusan koleksi snippet Node.js & JavaScript gratis siap salin dan unduh untuk kebutuhan bot WhatsApp, Telegram, serta otomasi web.',
  },
  {
    index: '03',
    title: 'Estetika Editorial Manga',
    desc: 'Dibangun dengan tipografi kontras tinggi di atas kanvas kertas hangat, navigasi cepat, dan tata letak responsif nyaman dipakai di ponsel maupun desktop.',
  },
];

export function AboutDeveloperSection() {
  const [avatarSrc, setAvatarSrc] = useState(ASSETS.developerAvatar);
  const [bannerFailed, setBannerFailed] = useState(false);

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
    <div className="space-y-12">
      {/* Studio Monograph Hero Banner */}
      <section className="border-[3px] border-[#0A0A0A] shadow-[8px_8px_0px_#0A0A0A] bg-[#0A0A0A] overflow-hidden">
        <div className="relative aspect-[16/9] sm:aspect-[21/9] w-full bg-[#161616] overflow-hidden">
          {!bannerFailed ? (
            <img
              src={ASSETS.mangaCreatorDesk}
              alt="Studio kerja Wahyu Ramadhan bergaya ilustrasi Manga"
              referrerPolicy="no-referrer"
              onError={() => setBannerFailed(true)}
              className="w-full h-full object-cover object-center"
            />
          ) : (
            <div className="w-full h-full screentone-light" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="font-mono text-xs text-[#FF6B6B] font-semibold">
                Tentang Pembuat · Edisi 2026
              </div>
              <h1 className="font-display text-3xl sm:text-5xl text-[#FAF8F3] leading-[1.06] text-balance">
                {DEVELOPER.name}
              </h1>
              <p className="text-sm sm:text-base text-[#E4E1D9] font-medium">
                {DEVELOPER.role} · {DEVELOPER.location}
              </p>
            </div>
            <a
              href={DEVELOPER.telegram}
              target="_blank"
              rel="noopener noreferrer"
              className="manga-btn-crimson px-5 py-2.5 text-xs inline-flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-end"
            >
              <span>Hubungi Telegram</span>
              <ArrowUpRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </section>

      {/* Asymmetric 12-Column Editorial Profile */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left Identity Column */}
        <div className="lg:col-span-4 space-y-5">
          <div className="aspect-square w-full max-w-[280px] mx-auto lg:mx-0 overflow-hidden border-[3px] border-[#0A0A0A] shadow-[6px_6px_0px_#0A0A0A] bg-[#ECEAE3]">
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

          <div className="text-center lg:text-left space-y-2 pt-1">
            <div className="flex items-center justify-center lg:justify-start gap-1.5 font-mono text-sm font-bold text-[#0A0A0A]">
              <span>{DEVELOPER.telegramHandle}</span>
              <BlueVerifiedBadge />
            </div>
            <p className="text-xs text-[#52504A] leading-relaxed font-medium">
              Kreator di balik GalaxyHub Tools &amp; API — fokus membangun layanan web cepat, transparan, dan 100% gratis untuk komunitas developer Indonesia.
            </p>
            <div className="pt-2">
              <a
                href={DEVELOPER.whatsappChannel}
                target="_blank"
                rel="noopener noreferrer"
                className="manga-btn-ink px-4 py-2.5 text-xs inline-flex items-center gap-2"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#19C37D]" />
                <span>Saluran WhatsApp Resmi</span>
              </a>
            </div>
          </div>
        </div>

        {/* Right Manifesto & Editorial Ledger */}
        <div className="lg:col-span-8 space-y-10">
          <div className="space-y-4">
            <div className="font-mono text-xs font-bold text-[#D61F26]">Catatan Pembuat</div>
            <h2 className="font-display text-2xl sm:text-4xl text-[#0A0A0A] leading-[1.12] text-balance">
              Merangkum alat penting developer dalam satu markas gratis yang cepat dan berkarakter.
            </h2>
            <p className="text-sm sm:text-base text-[#35332E] leading-[1.7] max-w-2xl">
              {DEVELOPER.bio} GalaxyHub dibuat agar siapa pun bisa mencoba endpoint REST API, menyalin kode bot, dan mengeksplorasi snippet komunitas tanpa hambatan biaya maupun tampilan yang membingungkan.
            </p>
          </div>

          {/* 3-Item Hairline-Divided Pillar List (no box-in-box clutter) */}
          <div className="divide-y-2 divide-[#0A0A0A]/20 border-y-2 border-[#0A0A0A]">
            {CAPABILITIES.map((cap) => (
              <div
                key={cap.index}
                className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6 items-baseline"
              >
                <div className="sm:col-span-1 font-mono text-xs font-bold text-[#D61F26] tabular-nums">
                  {cap.index}.
                </div>
                <div className="sm:col-span-4 font-display text-base sm:text-lg text-[#0A0A0A]">
                  {cap.title}
                </div>
                <p className="sm:col-span-7 text-xs sm:text-sm text-[#52504A] leading-relaxed font-medium">
                  {cap.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Clean Contact Ledger */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4 border-b-[3px] border-[#0A0A0A] pb-3">
          <h2 className="font-display text-2xl text-[#0A0A0A]">Kontak &amp; Kanal Resmi</h2>
          <span className="font-mono text-xs text-[#52504A]">Respons langsung</span>
        </div>

        <div className="divide-y divide-[#0A0A0A]/20 border-b-2 border-[#0A0A0A] bg-[#FFFFFF]">
          {SOCIAL_LINKS.map((link) => (
            <a
              key={link.id}
              href={link.href}
              target={link.id === 'email' ? undefined : '_blank'}
              rel={link.id === 'email' ? undefined : 'noopener noreferrer'}
              className="px-4 sm:px-6 py-4 flex items-center justify-between gap-4 hover:bg-[#0A0A0A] hover:text-[#FAF8F3] transition-colors group"
            >
              <div className="flex items-center gap-4 min-w-0">
                <span className="text-[#D61F26] group-hover:text-[#FF6B6B] shrink-0">
                  {iconFor(link.id)}
                </span>
                <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-4 min-w-0">
                  <span className="font-mono text-xs font-bold w-24 shrink-0 text-[#52504A] group-hover:text-[#DCDAD2]">
                    {link.label}
                  </span>
                  <span className="text-sm font-bold truncate">{link.value}</span>
                </div>
              </div>
              <ExternalLink className="w-4 h-4 shrink-0 opacity-60 group-hover:opacity-100" />
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}

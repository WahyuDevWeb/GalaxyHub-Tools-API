import React, { useRef, useState } from 'react';
import { ExternalLink, Film, Github, Mail, PlaySquare, Send, Upload, Video } from 'lucide-react';
import { ASSETS, DEVELOPER, SOCIAL_LINKS } from '../data/developer';

interface AboutDeveloperSectionProps {
  videoUrl: string;
  onSaveVideoUrl: (url: string) => void;
}

export function AboutDeveloperSection({ videoUrl, onSaveVideoUrl }: AboutDeveloperSectionProps) {
  const [draftUrl, setDraftUrl] = useState(videoUrl);
  const [savedToast, setSavedToast] = useState(false);
  const [fileError, setFileError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [avatarSrc, setAvatarSrc] = useState(ASSETS.developerAvatar);

  const iconFor = (id: string) => {
    switch (id) {
      case 'email':
        return <Mail className="w-4 h-4 text-[#0B0B10]" />;
      case 'telegram':
        return <Send className="w-4 h-4 text-[#0B0B10]" />;
      case 'tiktok':
        return <Video className="w-4 h-4 text-[#0B0B10]" />;
      case 'github':
        return <Github className="w-4 h-4 text-[#0B0B10]" />;
      default:
        return <PlaySquare className="w-4 h-4 text-[#0B0B10]" />;
    }
  };

  const handleApplyVideo = (e: React.FormEvent) => {
    e.preventDefault();
    setFileError('');
    onSaveVideoUrl(draftUrl.trim());
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1800);
  };

  const handleUploadLocalMp4 = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.includes('mp4') && !file.name.toLowerCase().endsWith('.mp4')) {
      setFileError('Wajib pilih file video berformat .mp4.');
      return;
    }
    setFileError('');
    const objectUrl = URL.createObjectURL(file);
    setDraftUrl('');
    onSaveVideoUrl(objectUrl);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1800);
  };

  return (
    <div className="space-y-8">
      {/* Collector Edition Developer Card */}
      <div className="comic-panel-cream halftone-light p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-4 flex flex-col items-center lg:items-start gap-4">
          <div className="w-40 h-40 sm:w-48 sm:h-48 overflow-hidden border-[3px] border-[#0B0B10] shadow-[6px_6px_0px_#FFC93C] bg-[#0B0B10]">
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
          <div className="text-center lg:text-left">
            <h2 className="font-display text-3xl font-extrabold text-[#0B0B10] leading-tight">
              {DEVELOPER.name}
            </h2>
            <p className="font-mono text-xs font-bold text-[#2D6BFF] mt-1">{DEVELOPER.role}</p>
            <p className="text-xs font-semibold text-[#5C5549] mt-0.5">{DEVELOPER.location}</p>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-6">
          <div className="space-y-2">
            <div className="inline-block bg-[#0B0B10] text-[#FFC93C] px-2.5 py-0.5 font-mono text-[11px] font-bold">
              PROFIL PEMBUAT
            </div>
            <h3 className="font-display text-2xl font-extrabold text-[#0B0B10]">
              Dibangun Langsung oleh Manusia untuk Kecepatan Nyata
            </h3>
            <p className="text-sm text-[#35322C] leading-relaxed max-w-2xl font-medium">
              {DEVELOPER.bio} GalaxyHub dibuat agar ringan saat dijalankan lewat GitHub &amp; Vercel, tampil berani dengan karakter komik editorial, serta mendukung background video MP4 langsung.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {SOCIAL_LINKS.map((link) => (
              <a
                key={link.id}
                href={link.href}
                target={link.id === 'email' ? undefined : '_blank'}
                rel={link.id === 'email' ? undefined : 'noopener noreferrer'}
                className="p-4 bg-[#FFFDF8] border-[2.5px] border-[#0B0B10] shadow-[4px_4px_0px_#0B0B10] hover:bg-[#FFC93C] transition-all flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 bg-[#FFC93C] group-hover:bg-[#FFFDF8] border-2 border-[#0B0B10] flex items-center justify-center shrink-0">
                    {iconFor(link.id)}
                  </div>
                  <div className="min-w-0">
                    <div className="font-mono text-[11px] font-bold text-[#5C5549] group-hover:text-[#0B0B10]">
                      {link.label.toUpperCase()}
                    </div>
                    <div className="text-sm font-bold text-[#0B0B10] truncate">{link.value}</div>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-[#0B0B10] shrink-0" />
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Mandatory MP4 Video Background Studio */}
      <div className="comic-panel-gold p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 bg-[#FFC93C] text-[#0B0B10] border-2 border-[#0B0B10] flex items-center justify-center">
            <Film className="w-4 h-4" />
          </span>
          <div>
            <h3 className="font-display text-xl font-extrabold text-[#F6EFE2]">
              Pengaturan Video Background (Wajib MP4)
            </h3>
            <p className="text-xs text-[#D8CEBB]">
              Tidak memakai gambar diam — background selalu memutar video MP4 looping otomatis atau kanvas animasi komik dinamis.
            </p>
          </div>
        </div>

        <p className="text-xs text-[#D8CEBB] leading-relaxed max-w-2xl">
          Link Pinterest pendek (
          <a
            href={DEVELOPER.pinterestRef}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#FFC93C] font-semibold underline"
          >
            pin.it/2mp37TvdH
          </a>
          ) memblokir pemutaran langsung. Unduh videonya sebagai <code className="font-mono text-white">.mp4</code> lalu:
          <br />1) Klik <strong>Upload File MP4</strong> untuk langsung memutar di browser ini, ATAU
          <br />2) Simpan file ke <code className="font-mono text-[#FFC93C]">public/bg.mp4</code> sebelum push ke GitHub/Vercel agar otomatis berputar untuk semua pengunjung, ATAU
          <br />3) Tempel URL direct stream <code className="font-mono text-white">.mp4</code> (misal <code className="font-mono text-white">https://v1.pinimg.com/.../video.mp4</code>).
        </p>

        <form onSubmit={handleApplyVideo} className="flex flex-col sm:flex-row gap-3">
          <input
            type="url"
            value={draftUrl}
            onChange={(e) => setDraftUrl(e.target.value)}
            placeholder="Tempel URL direct video (.mp4)"
            className="comic-input flex-1 px-4 py-2.5 text-sm font-mono"
          />
          <button type="submit" className="comic-btn-gold px-5 py-2.5 text-sm cursor-pointer shrink-0">
            {savedToast ? 'Video Aktif!' : 'Pasang URL MP4'}
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="comic-btn-cobalt px-5 py-2.5 text-sm inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
          >
            <Upload className="w-4 h-4" />
            <span>Upload MP4</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="video/mp4,.mp4"
            onChange={handleUploadLocalMp4}
            className="hidden"
          />
          {videoUrl && (
            <button
              type="button"
              onClick={() => {
                setDraftUrl('');
                onSaveVideoUrl('');
              }}
              className="comic-btn-dark px-4 py-2.5 text-xs cursor-pointer shrink-0"
            >
              Reset
            </button>
          )}
        </form>

        {fileError && (
          <div className="bg-[#FF4D4D] text-white border-2 border-[#0B0B10] px-3.5 py-2 text-xs font-bold">
            {fileError}
          </div>
        )}
      </div>
    </div>
  );
}

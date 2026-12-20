import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { ASSETS, DEVELOPER } from '../data/developer';
import { signInWithGoogle } from '../firebase';

export interface AuthSessionUser {
  id: string;
  email: string;
  name: string;
  provider: 'email-otp' | 'google';
  emailVerified: boolean;
  apiKey: string;
  nexaApiKey: string;
  channelJoined: boolean;
  totalRequests: number;
  role?: 'admin' | 'user';
  isAdmin?: boolean;
  limitBalance?: number;
  totalLimitUsed?: number;
  globalKeyReady?: boolean;
}

interface AuthGateProps {
  onEmailAuthenticated: (token: string, user: AuthSessionUser) => void;
}

interface ServerStatus {
  emailProviderConfigured: boolean;
  emailProvider: 'resend' | 'smtp' | 'none';
  totalEndpoints?: number;
}

type Screen = 'intro' | 'register' | 'login' | 'reset';

export function AuthGate({ onEmailAuthenticated }: AuthGateProps) {
  const [screen, setScreen] = useState<Screen>('intro');
  const [otpStep, setOtpStep] = useState<'email' | 'code'>('email');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [honeypot, setHoneypot] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [accountExistsHint, setAccountExistsHint] = useState(false);
  const [notice, setNotice] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [serverStatus, setServerStatus] = useState<ServerStatus | null>(null);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    fetch('/api/auth/status')
      .then((r) => r.json())
      .then((d) => setServerStatus(d))
      .catch(() => setServerStatus(null));
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  const navigateScreen = (next: Screen) => {
    setError('');
    setNotice('');
    setAccountExistsHint(false);
    setShowPassword(false);
    if (next === 'register' || next === 'reset') {
      setOtpStep('email');
      setOtpDigits(['', '', '', '', '', '']);
    }
    setScreen(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleSendOtp = async (purpose: 'register' | 'reset', e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    setNotice('');
    setAccountExistsHint(false);
    if (!email.trim() || !email.includes('@')) {
      setError('Masukkan alamat email yang valid.');
      return;
    }
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/send-otp', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          name: name.trim(),
          website: honeypot,
          purpose,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        if (data.code === 'ACCOUNT_EXISTS') {
          setAccountExistsHint(true);
        }
        setError(data.error || 'Gagal mengirim kode verifikasi email.');
        return;
      }
      setOtpStep('code');
      setCooldown(data.cooldownSeconds || 60);
      setNotice(data.message || 'Kode verifikasi 6 digit telah dikirim ke email Anda.');
      window.setTimeout(() => otpRefs.current[0]?.focus(), 120);
    } catch {
      setError('Tidak dapat terhubung ke server. Periksa koneksi Anda.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const code = otpDigits.join('');
    if (code.length !== 6) {
      setError('Masukkan lengkap 6 digit kode verifikasi dari email.');
      return;
    }
    if (password.length < 6) {
      setError('Password wajib diisi minimal 6 karakter agar Anda bisa login kembali tanpa minta kode email lagi.');
      return;
    }
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          code,
          name: name.trim(),
          password,
          website: honeypot,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Kode verifikasi tidak valid.');
        return;
      }
      onEmailAuthenticated(data.token, data.user);
    } catch {
      setError('Gagal memverifikasi kode. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Email atau password salah.');
        return;
      }
      onEmailAuthenticated(data.token, data.user);
    } catch {
      setError('Gagal menghubungi server autentikasi.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setNotice('');
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setError(msg);
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleOtpChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      return;
    }
    const chars = cleaned.slice(0, 6 - index).split('');
    const next = [...otpDigits];
    chars.forEach((ch, offset) => {
      next[index + offset] = ch;
    });
    setOtpDigits(next);
    const focusIdx = Math.min(5, index + chars.length);
    otpRefs.current[focusIdx]?.focus();
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const renderGoogleButton = () => (
    <button
      type="button"
      onClick={handleGoogleLogin}
      disabled={googleLoading}
      className="manga-btn-ink w-full py-3 px-4 text-sm flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60"
    >
      <span className="bg-white p-1 flex items-center justify-center shrink-0">
        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
          <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
          <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z" />
          <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
        </svg>
      </span>
      <span className="whitespace-nowrap">
        {googleLoading ? 'Menghubungkan...' : 'Lanjutkan dengan Google'}
      </span>
    </button>
  );

  const epCount = serverStatus?.totalEndpoints || 72;

  return (
    <div className="min-h-[100svh] w-full flex flex-col relative bg-[#FAF8F3]">
      {/* Crisp Top Editorial Masthead (Always pinned cleanly at top) */}
      <header className="w-full bg-[#0A0A0A] text-[#FAF8F3] border-b-[3px] border-[#0A0A0A] px-4 sm:px-6 h-11 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-2 h-2 bg-[#D61F26] shrink-0" />
          <span className="font-mono text-[11px] font-bold tracking-wider truncate">
            GALAXYHUB · {epCount} ENDPOINT · ED. 2026
          </span>
        </div>
        <div className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#DCDAD2] shrink-0">
          <span className="hidden sm:inline">{DEVELOPER.telegramHandle}</span>
          <BadgeCheck className="w-3.5 h-3.5 text-[#1D9BF0]" />
        </div>
      </header>

      <AnimatePresence mode="wait">
        {screen === 'intro' && (
          <motion.main
            key="screen-intro"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.24 }}
            className="flex-1 w-full screentone-light flex items-center justify-center px-4 sm:px-6 lg:px-8 py-6 sm:py-10"
          >
            <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 border-[3px] border-[#0A0A0A] shadow-[10px_10px_0px_#0A0A0A] bg-[#FAF8F3] overflow-hidden">
              {/* Left: Clean, Unobstructed Rooftop Manga Artwork */}
              <div className="lg:col-span-6 relative bg-[#0A0A0A] min-h-[270px] sm:min-h-[380px] lg:min-h-[540px] border-b-[3px] lg:border-b-0 lg:border-r-[3px] border-[#0A0A0A] overflow-hidden">
                <img
                  src={ASSETS.comicAuthPoster}
                  alt="GalaxyHub Japanese Manga Cover"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover object-top"
                />
                {/* Subtle bottom gradient only for crisp corner label */}
                <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0A0A0A]/80 via-[#0A0A0A]/25 to-transparent pointer-events-none" />
                <div className="absolute top-4 left-4 flex items-center gap-2">
                  <span className="bg-[#0A0A0A] text-[#FAF8F3] border-2 border-[#FAF8F3] shadow-[3px_3px_0px_#D61F26] px-3 py-1 font-display text-sm tracking-tight">
                    GALAXYHUB
                  </span>
                </div>
                <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold tracking-widest uppercase text-[#FAF8F3]/95 bg-[#0A0A0A]/75 px-2.5 py-1 border border-white/25">
                    VOL. 02 · SHŌNEN EDITION
                  </span>
                  <span className="font-mono text-[10px] font-bold text-white bg-[#D61F26] px-2 py-1 border border-[#0A0A0A]">
                    GRATIS
                  </span>
                </div>
              </div>

              {/* Right: Clean Editorial Title & CTA Spread */}
              <div className="lg:col-span-6 bg-[#FFFFFF] p-6 sm:p-9 lg:p-11 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <span className="h-[3px] w-7 bg-[#D61F26]" />
                    <span className="font-mono text-[11px] font-bold tracking-widest uppercase text-[#D61F26]">
                      Markas Developer &amp; Bot
                    </span>
                  </div>

                  <h1 className="font-display text-[2rem] sm:text-4xl lg:text-[2.65rem] text-[#0A0A0A] leading-[1.06] tracking-tight">
                    Tools &amp; REST API dalam Satu Markas.
                  </h1>

                  <p className="text-sm text-[#52504A] leading-relaxed font-medium">
                    Akses cepat AI, Downloader, Search, Islami, Anime, Canvas, dan Developer Tools untuk kebutuhan website maupun bot WhatsApp/Telegram Anda.
                  </p>

                  {/* Crisp 3-Stat Ledger */}
                  <div className="grid grid-cols-3 border-2 border-[#0A0A0A] divide-x-2 divide-[#0A0A0A] bg-[#FAF8F3] pt-0">
                    {[
                      { num: String(epCount), label: 'Endpoint' },
                      { num: '63', label: 'Tanpa Key' },
                      { num: '11', label: 'Kategori' },
                    ].map((st) => (
                      <div key={st.label} className="py-3 px-2 text-center">
                        <div className="font-mono text-xl sm:text-2xl font-bold text-[#0A0A0A] leading-none">
                          {st.num}
                        </div>
                        <div className="font-mono text-[10px] font-bold text-[#52504A] uppercase tracking-wider mt-1">
                          {st.label}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Clean Action Area */}
                <div className="space-y-3 pt-2">
                  <button
                    type="button"
                    onClick={() => navigateScreen('register')}
                    className="manga-btn-crimson w-full py-3.5 px-6 text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Lanjut Daftar Akun</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateScreen('login')}
                    className="manga-btn-paper w-full py-3 px-6 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>Sudah punya akun? Masuk</span>
                  </button>

                  <div className="pt-2 border-t border-[#0A0A0A]/15 flex items-center justify-between gap-2 text-[11px] font-medium text-[#52504A]">
                    <span>Karya <strong className="text-[#0A0A0A]">{DEVELOPER.name}</strong></span>
                    <span className="inline-flex items-center gap-1 font-mono font-bold text-[#0A0A0A]">
                      {DEVELOPER.telegramHandle}
                      <BadgeCheck className="w-3.5 h-3.5 text-[#1D9BF0]" />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </motion.main>
        )}

        {(screen === 'register' || screen === 'reset' || screen === 'login') && (
          <motion.section
            key={`screen-auth-${screen}`}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22 }}
            className="flex-1 w-full screentone-light flex flex-col items-center justify-center px-4 py-6 sm:py-10 gap-4"
          >
            <div className="w-full max-w-[860px] flex items-center justify-between">
              <button
                type="button"
                onClick={() => navigateScreen(screen === 'reset' ? 'login' : 'intro')}
                className="manga-btn-paper px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{screen === 'reset' ? 'Kembali ke Login' : 'Cover Awal'}</span>
              </button>
              <span className="bg-[#0A0A0A] text-[#FAF8F3] px-3 py-1 font-display text-xs shadow-[3px_3px_0px_#D61F26]">
                GALAXYHUB
              </span>
            </div>

            <div className="w-full max-w-[860px] grid grid-cols-1 md:grid-cols-12 border-[3px] border-[#0A0A0A] shadow-[8px_8px_0px_#0A0A0A] bg-[#FFFFFF] overflow-hidden">
              {/* Desktop Left Visual Strip */}
              <div className="hidden md:flex md:col-span-5 relative bg-[#0A0A0A] border-r-[3px] border-[#0A0A0A] flex-col justify-between p-6 overflow-hidden">
                <img
                  src={ASSETS.comicAuthPoster}
                  alt="GalaxyHub Artwork"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover object-top opacity-45"
                />
                <div className="relative z-10 inline-flex items-center gap-2 self-start bg-[#0A0A0A] border border-white/40 px-2.5 py-1 font-mono text-[10px] font-bold text-white">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#D61F26]" />
                  <span>AKSES TERVERIFIKASI</span>
                </div>
                <div className="relative z-10 space-y-2 bg-[#0A0A0A]/90 border-2 border-[#FAF8F3] p-4 shadow-[4px_4px_0px_#D61F26]">
                  <div className="font-display text-lg text-[#FAF8F3] leading-tight">
                    {screen === 'login'
                      ? 'Selamat Datang Kembali.'
                      : screen === 'reset'
                      ? 'Pulihkan Akun Anda.'
                      : 'Cukup Daftar Sekali.'}
                  </div>
                  <p className="text-[11px] text-[#DCDAD2] leading-relaxed">
                    Untuk penyimpanan permanen lintas perangkat, paling aman gunakan tombol <strong>Lanjutkan dengan Google</strong>.
                  </p>
                </div>
              </div>

              {/* Form Column */}
              <div className="md:col-span-7 flex flex-col">
                {screen !== 'reset' && (
                  <div className="grid grid-cols-2 border-b-2 border-[#0A0A0A] bg-[#F2EFE8]">
                    <button
                      type="button"
                      onClick={() => navigateScreen('register')}
                      className={`py-3 text-xs font-bold border-r border-[#0A0A0A] cursor-pointer transition-colors ${
                        screen === 'register'
                          ? 'bg-[#FFFFFF] text-[#0A0A0A] shadow-[inset_0_-3px_0_#D61F26]'
                          : 'text-[#52504A] hover:text-[#0A0A0A]'
                      }`}
                    >
                      Daftar Akun
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateScreen('login')}
                      className={`py-3 text-xs font-bold cursor-pointer transition-colors ${
                        screen === 'login'
                          ? 'bg-[#FFFFFF] text-[#0A0A0A] shadow-[inset_0_-3px_0_#0A0A0A]'
                          : 'text-[#52504A] hover:text-[#0A0A0A]'
                      }`}
                    >
                      Masuk Akun
                    </button>
                  </div>
                )}

                <div className="p-6 sm:p-8 space-y-5 flex-1">
                  <div className="space-y-1">
                    <div className="font-mono text-[10px] font-bold tracking-widest uppercase text-[#D61F26]">
                      {screen === 'login'
                        ? 'MASUK MEMBER'
                        : screen === 'reset'
                        ? 'PEMULIHAN PASSWORD'
                        : 'REGISTRASI MEMBER'}
                    </div>
                    <h2 className="font-display text-2xl sm:text-[1.7rem] text-[#0A0A0A] leading-tight">
                      {screen === 'login'
                        ? 'Masuk ke GalaxyHub'
                        : screen === 'reset'
                        ? 'Reset Password'
                        : 'Buat Akun Baru'}
                    </h2>
                  </div>

                  {screen !== 'reset' && (
                    <>
                      {renderGoogleButton()}
                      <div className="flex items-center gap-3 font-mono text-[10px] font-bold text-[#52504A]">
                        <div className="h-[1px] flex-1 bg-[#0A0A0A]/25" />
                        <span>{screen === 'login' ? 'ATAU EMAIL & PASSWORD' : 'ATAU DAFTAR EMAIL OTP'}</span>
                        <div className="h-[1px] flex-1 bg-[#0A0A0A]/25" />
                      </div>
                    </>
                  )}

                  {screen === 'login' ? (
                    <form onSubmit={handlePasswordLogin} className="space-y-3.5">
                      <div className="space-y-1">
                        <label htmlFor="login-email" className="block text-xs font-bold text-[#0A0A0A]">
                          Email Terdaftar
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-[#0A0A0A]/55 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="login-email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="nama@email.com"
                            className="manga-input w-full pl-10 pr-3.5 py-2.5 text-sm font-medium"
                            required
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <label htmlFor="login-pw" className="block text-xs font-bold text-[#0A0A0A]">
                            Password
                          </label>
                          <button
                            type="button"
                            onClick={() => navigateScreen('reset')}
                            className="text-[11px] font-bold text-[#D61F26] hover:underline cursor-pointer"
                          >
                            Lupa Password?
                          </button>
                        </div>
                        <div className="relative">
                          <KeyRound className="w-4 h-4 text-[#0A0A0A]/55 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="login-pw"
                            type={showPassword ? 'text' : 'password'}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Password akun Anda"
                            className="manga-input w-full pl-10 pr-11 py-2.5 text-sm font-medium"
                            required
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#52504A] hover:text-[#0A0A0A] cursor-pointer"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {error && (
                        <div className="border-2 border-[#0A0A0A] bg-[#D61F26] text-white px-3.5 py-2.5 text-xs font-semibold">
                          {error}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={loading}
                        className="manga-btn-crimson w-full py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        <UserCheck className="w-4 h-4" />
                        <span>{loading ? 'Memeriksa...' : 'Masuk Sekarang'}</span>
                      </button>
                    </form>
                  ) : (
                    <AnimatePresence mode="wait">
                      {otpStep === 'email' ? (
                        <motion.form
                          key="otp-email"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.15 }}
                          onSubmit={(e) => handleSendOtp(screen === 'reset' ? 'reset' : 'register', e)}
                          className="space-y-3.5"
                        >
                          <input
                            type="text"
                            name="website"
                            tabIndex={-1}
                            autoComplete="off"
                            value={honeypot}
                            onChange={(e) => setHoneypot(e.target.value)}
                            className="hidden"
                            aria-hidden="true"
                          />

                          {screen === 'register' && (
                            <div className="space-y-1">
                              <label htmlFor="reg-name" className="block text-xs font-bold text-[#0A0A0A]">
                                Nama Lengkap
                              </label>
                              <input
                                id="reg-name"
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Contoh: Wahyu Ramadhan"
                                className="manga-input w-full px-3.5 py-2.5 text-sm font-medium"
                                required
                              />
                            </div>
                          )}

                          <div className="space-y-1">
                            <label htmlFor="reg-email" className="block text-xs font-bold text-[#0A0A0A]">
                              Alamat Email Aktif
                            </label>
                            <div className="relative">
                              <Mail className="w-4 h-4 text-[#0A0A0A]/55 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                id="reg-email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="nama@email.com"
                                className="manga-input w-full pl-10 pr-3.5 py-2.5 text-sm font-medium"
                                required
                              />
                            </div>
                          </div>

                          {serverStatus && !serverStatus.emailProviderConfigured && (
                            <div className="border-2 border-[#0A0A0A] bg-[#F2EFE8] px-3.5 py-2.5 text-xs text-[#0A0A0A] leading-relaxed">
                              <strong>Info:</strong> Pengiriman OTP email belum aktif di server ini. Gunakan tombol <strong>Lanjutkan dengan Google</strong> di atas agar akun langsung tersimpan permanen di Cloud.
                            </div>
                          )}

                          {error && (
                            <div className="border-2 border-[#0A0A0A] bg-[#D61F26] text-white px-3.5 py-2.5 text-xs font-semibold space-y-2">
                              <div>{error}</div>
                              {accountExistsHint && (
                                <button
                                  type="button"
                                  onClick={() => navigateScreen('login')}
                                  className="bg-white text-[#0A0A0A] border-2 border-[#0A0A0A] px-3 py-1 text-xs font-bold cursor-pointer"
                                >
                                  Buka Halaman Login →
                                </button>
                              )}
                            </div>
                          )}

                          <button
                            type="submit"
                            disabled={loading}
                            className="manga-btn-crimson w-full py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                          >
                            <ShieldCheck className="w-4 h-4" />
                            <span>
                              {loading
                                ? 'Mengirim Kode...'
                                : screen === 'reset'
                                ? 'Kirim Kode Reset'
                                : 'Kirim Kode Verifikasi'}
                            </span>
                          </button>
                        </motion.form>
                      ) : (
                        <motion.form
                          key="otp-code"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.15 }}
                          onSubmit={handleVerifyOtp}
                          className="space-y-4"
                        >
                          {notice && (
                            <div className="border-2 border-[#0A0A0A] bg-[#0F7B53] text-white px-3.5 py-2.5 text-xs font-semibold">
                              {notice}
                            </div>
                          )}

                          <div className="grid grid-cols-6 gap-2">
                            {otpDigits.map((digit, idx) => (
                              <input
                                key={idx}
                                ref={(el) => {
                                  otpRefs.current[idx] = el;
                                }}
                                type="text"
                                inputMode="numeric"
                                maxLength={6}
                                value={digit}
                                onChange={(e) => handleOtpChange(idx, e.target.value)}
                                onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                                aria-label={`Digit OTP ${idx + 1}`}
                                className="manga-input h-12 text-center font-mono text-xl font-bold"
                              />
                            ))}
                          </div>

                          <div className="space-y-1">
                            <label htmlFor="otp-pw" className="block text-xs font-bold text-[#0A0A0A]">
                              {screen === 'reset' ? 'Password Baru (Wajib)' : 'Buat Password Login (Wajib)'}
                            </label>
                            <div className="relative">
                              <KeyRound className="w-4 h-4 text-[#0A0A0A]/55 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                id="otp-pw"
                                type={showPassword ? 'text' : 'password'}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Minimal 6 karakter"
                                className="manga-input w-full pl-10 pr-11 py-2.5 text-sm font-medium"
                                required
                                minLength={6}
                              />
                              <button
                                type="button"
                                onClick={() => setShowPassword((v) => !v)}
                                aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#52504A] hover:text-[#0A0A0A] cursor-pointer"
                              >
                                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </div>
                          </div>

                          {error && (
                            <div className="border-2 border-[#0A0A0A] bg-[#D61F26] text-white px-3.5 py-2.5 text-xs font-semibold">
                              {error}
                            </div>
                          )}

                          <button
                            type="submit"
                            disabled={loading}
                            className="manga-btn-crimson w-full py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                          >
                            <ShieldCheck className="w-4 h-4" />
                            <span>
                              {loading
                                ? 'Memverifikasi...'
                                : screen === 'reset'
                                ? 'Simpan Password Baru'
                                : 'Verifikasi & Aktifkan Akun'}
                            </span>
                          </button>

                          <div className="flex items-center justify-between text-xs pt-1">
                            <button
                              type="button"
                              onClick={() => setOtpStep('email')}
                              className="text-[#52504A] hover:text-[#0A0A0A] font-bold cursor-pointer"
                            >
                              Ganti email
                            </button>
                            <button
                              type="button"
                              disabled={cooldown > 0 || loading}
                              onClick={() => handleSendOtp(screen === 'reset' ? 'reset' : 'register')}
                              className="inline-flex items-center gap-1.5 font-bold text-[#D61F26] disabled:text-[#52504A] cursor-pointer disabled:cursor-not-allowed"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>{cooldown > 0 ? `Kirim ulang (${cooldown}d)` : 'Kirim ulang kode'}</span>
                            </button>
                          </div>
                        </motion.form>
                      )}
                    </AnimatePresence>
                  )}
                </div>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}

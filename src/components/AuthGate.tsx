import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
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
  totalRequests: number;
}

interface AuthGateProps {
  onEmailAuthenticated: (token: string, user: AuthSessionUser) => void;
}

interface ServerStatus {
  emailProviderConfigured: boolean;
  emailProvider: 'resend' | 'smtp' | 'none';
  geminiConfigured: boolean;
}

type Screen = 'intro' | 'register' | 'login';

export function AuthGate({ onEmailAuthenticated }: AuthGateProps) {
  const [screen, setScreen] = useState<Screen>('intro');
  const [otpStep, setOtpStep] = useState<'email' | 'code'>('email');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [honeypot, setHoneypot] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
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
    if (next === 'register') {
      setOtpStep('email');
    }
    setScreen(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    setNotice('');
    if (!email.trim() || !email.includes('@')) {
      setError('Masukkan alamat email yang valid.');
      return;
    }
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          name: name.trim(),
          website: honeypot,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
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
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          code,
          name: name.trim(),
          password: password.length >= 6 ? password : undefined,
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
      className="comic-btn-cobalt w-full py-3 px-4 text-sm flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60"
    >
      <span className="bg-white rounded-sm p-1 flex items-center justify-center shrink-0">
        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
          <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
          <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z" />
          <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
        </svg>
      </span>
      <span className="whitespace-nowrap">
        {googleLoading ? 'Menghubungkan...' : 'Masuk dengan Google'}
      </span>
    </button>
  );

  return (
    <div className="min-h-screen w-full relative">
      <AnimatePresence mode="wait">
        {screen === 'intro' && (
          <motion.main
            key="screen-intro"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.24 }}
            className="flex flex-col items-center px-4 pb-16"
          >
            {/* Opening Comic Cover Poster */}
            <div className="w-full min-h-[100svh] flex flex-col items-center justify-center py-8 gap-6">
              <div className="w-full max-w-[460px] lg:max-w-[520px] relative min-h-[520px] sm:min-h-[580px] overflow-hidden border-[3px] border-[#0B0B10] shadow-[10px_10px_0px_#0B0B10] bg-[#141622] flex flex-col justify-between">
                <img
                  src={ASSETS.comicAuthPoster}
                  alt="GalaxyHub Graphic Novel Cover"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />

                {/* Top comic banner */}
                <div className="relative z-10 p-5 sm:p-7 flex items-center justify-between gap-3">
                  <span className="inline-block bg-[#FFC93C] text-[#0B0B10] border-2 border-[#0B0B10] shadow-[3px_3px_0px_#0B0B10] px-3.5 py-1.5 font-display text-lg sm:text-xl font-extrabold tracking-tight">
                    GALAXYHUB
                  </span>
                  <span className="bg-[#0B0B10] text-[#F6EFE2] border-2 border-[#F6EFE2]/35 px-3 py-1.5 font-mono text-xs font-bold">
                    ED. 01
                  </span>
                </div>

                {/* Bottom bold caption plate */}
                <div className="relative z-10 m-5 sm:m-7 p-6 sm:p-7 bg-[#0B0B10]/92 border-2 border-[#FFC93C] shadow-[5px_5px_0px_#FFC93C]">
                  <h1 className="font-display text-3xl sm:text-[2.25rem] font-extrabold leading-[1.06] text-[#F6EFE2]">
                    68+ Tools Digital &amp; REST API dalam Satu Markas.
                  </h1>
                  <p className="text-xs sm:text-sm text-[#D8CEBB] mt-3 leading-relaxed">
                    Downloader, AI Studio, Stalker, Islami, Anime, Info &amp; Developer Tools. Wajib verifikasi email asli sebelum masuk.
                  </p>
                </div>
              </div>
            </div>

            {/* Clean CTA directly below the opening cover */}
            <div className="w-full max-w-[460px] lg:max-w-[520px] comic-panel-gold p-6 sm:p-7 text-center space-y-3.5">
              <button
                type="button"
                onClick={() => navigateScreen('register')}
                className="comic-btn-gold w-full py-3.5 px-6 text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Lanjut Daftar Akun</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigateScreen('login')}
                className="comic-btn-dark w-full py-2.5 px-6 text-xs cursor-pointer"
              >
                Sudah punya akun? Masuk
              </button>
            </div>
          </motion.main>
        )}

        {screen === 'register' && (
          <motion.section
            key="screen-register"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
            className="min-h-[100svh] px-4 py-8 sm:py-12 flex flex-col items-center justify-center gap-4"
          >
            <div className="w-full max-w-[480px] flex items-center justify-between">
              <button
                type="button"
                onClick={() => navigateScreen('intro')}
                className="comic-btn-dark px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#FFC93C]" />
                <span>Kembali</span>
              </button>
              <span className="inline-block bg-[#FFC93C] text-[#0B0B10] border-2 border-[#0B0B10] shadow-[3px_3px_0px_#0B0B10] px-2.5 py-0.5 font-display text-sm font-extrabold">
                GALAXYHUB
              </span>
            </div>

            <div className="w-full max-w-[480px] comic-panel-cream halftone-light p-7 sm:p-10 space-y-5">
              <div className="space-y-1.5">
                <div className="font-mono text-[11px] font-bold text-[#2D6BFF] tracking-wider uppercase">
                  Halaman Pendaftaran
                </div>
                <h2 className="font-display text-3xl font-extrabold text-[#0B0B10] leading-tight">
                  Daftar Akun Baru
                </h2>
                <p className="text-sm text-[#4A463E]">
                  Terima kode 6 digit asli di inbox email Anda atau daftar instan lewat Google.
                </p>
              </div>

              {renderGoogleButton()}

              <div className="flex items-center gap-3 font-mono text-[11px] font-bold text-[#6B6458]">
                <div className="h-[2px] flex-1 bg-[#0B0B10]/20" />
                <span>ATAU DAFTAR EMAIL</span>
                <div className="h-[2px] flex-1 bg-[#0B0B10]/20" />
              </div>

              <AnimatePresence mode="wait">
                {otpStep === 'email' ? (
                  <motion.form
                    key="otp-email"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16 }}
                    onSubmit={handleSendOtp}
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

                    <div className="space-y-1">
                      <label htmlFor="reg-name" className="block text-xs font-bold text-[#0B0B10]">
                        Nama Lengkap
                      </label>
                      <input
                        id="reg-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Contoh: Wahyu Ramadhan"
                        className="comic-input-light w-full px-3.5 py-2.5 text-sm font-medium"
                        required
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="reg-email" className="block text-xs font-bold text-[#0B0B10]">
                        Alamat Email Aktif
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#0B0B10]/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="reg-email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="nama@email.com"
                          className="comic-input-light w-full pl-10 pr-3.5 py-2.5 text-sm font-medium"
                          required
                        />
                      </div>
                    </div>

                    {serverStatus && !serverStatus.emailProviderConfigured && (
                      <div className="border-2 border-[#0B0B10] bg-[#FFE7A0] px-3.5 py-2.5 text-xs text-[#0B0B10] leading-relaxed font-medium shadow-[3px_3px_0px_#0B0B10]">
                        OTP email siap dipakai setelah <code className="font-mono font-bold">RESEND_API_KEY</code> atau <code className="font-mono font-bold">SMTP_*</code> diisi di Vercel / Secrets. Untuk akses cepat sekarang, tekan tombol <strong>Masuk dengan Google</strong> di atas.
                      </div>
                    )}

                    {error && (
                      <div className="border-2 border-[#0B0B10] bg-[#FF4D4D] text-white px-3.5 py-2.5 text-xs font-semibold shadow-[3px_3px_0px_#0B0B10]">
                        {error}
                      </div>
                    )}
                    {notice && (
                      <div className="border-2 border-[#0B0B10] bg-[#0B0B10] text-[#FFC93C] px-3.5 py-2.5 text-xs font-semibold">
                        {notice}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="comic-btn-gold w-full py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <span>{loading ? 'Mengirim Kode...' : 'Kirim Kode 6 Digit ke Email'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </motion.form>
                ) : (
                  <motion.form
                    key="otp-verify"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16 }}
                    onSubmit={handleVerifyOtp}
                    className="space-y-4"
                  >
                    <div className="text-xs font-semibold text-[#0B0B10] flex items-center justify-between gap-2">
                      <span className="truncate">Ke: {email}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setOtpStep('email');
                          setOtpDigits(['', '', '', '', '', '']);
                          setError('');
                        }}
                        className="text-[#2D6BFF] underline shrink-0 cursor-pointer"
                      >
                        Ganti
                      </button>
                    </div>

                    <div className="grid grid-cols-6 gap-2">
                      {otpDigits.map((digit, i) => (
                        <input
                          key={i}
                          ref={(el) => {
                            otpRefs.current[i] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={digit}
                          onChange={(e) => handleOtpChange(i, e.target.value)}
                          onKeyDown={(e) => handleOtpKeyDown(i, e)}
                          aria-label={`Digit kode ke-${i + 1}`}
                          className="comic-input-light h-12 text-center font-mono text-xl font-bold tabular-nums"
                        />
                      ))}
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="otp-pw" className="block text-xs font-bold text-[#0B0B10]">
                        Set Password Login Berikutnya (Opsional)
                      </label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-[#0B0B10]/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="otp-pw"
                          type="password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Minimal 6 karakter"
                          className="comic-input-light w-full pl-10 pr-3.5 py-2.5 text-sm font-medium"
                        />
                      </div>
                    </div>

                    {error && (
                      <div className="border-2 border-[#0B0B10] bg-[#FF4D4D] text-white px-3.5 py-2.5 text-xs font-semibold shadow-[3px_3px_0px_#0B0B10]">
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="comic-btn-gold w-full py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>{loading ? 'Memeriksa...' : 'Verifikasi & Buka Markas'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={cooldown > 0 || loading}
                      onClick={() => handleSendOtp()}
                      className="w-full text-xs font-bold text-[#0B0B10] hover:text-[#2D6BFF] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{cooldown > 0 ? `Kirim ulang dalam ${cooldown}s` : 'Kirim ulang kode'}</span>
                    </button>
                  </motion.form>
                )}
              </AnimatePresence>

              <div className="pt-4 border-t-2 border-[#0B0B10]/15 flex items-center justify-between gap-2 text-xs font-bold text-[#4A463E]">
                <span>Sudah punya akun?</span>
                <button
                  type="button"
                  onClick={() => navigateScreen('login')}
                  className="text-[#2D6BFF] underline hover:text-[#0B0B10] cursor-pointer whitespace-nowrap"
                >
                  Masuk ke Akun
                </button>
              </div>
            </div>

            <div className="text-[11px] font-mono font-bold text-[#F6EFE2]/75">
              By {DEVELOPER.name} ·{' '}
              <a
                href={DEVELOPER.telegram}
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-[#FFC93C]"
              >
                {DEVELOPER.telegramHandle}
              </a>
            </div>
          </motion.section>
        )}

        {screen === 'login' && (
          <motion.section
            key="screen-login"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
            className="min-h-[100svh] px-4 py-8 sm:py-12 flex flex-col items-center justify-center gap-4"
          >
            <div className="w-full max-w-[480px] flex items-center justify-between">
              <button
                type="button"
                onClick={() => navigateScreen('intro')}
                className="comic-btn-dark px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#FFC93C]" />
                <span>Kembali</span>
              </button>
              <span className="inline-block bg-[#FFC93C] text-[#0B0B10] border-2 border-[#0B0B10] shadow-[3px_3px_0px_#0B0B10] px-2.5 py-0.5 font-display text-sm font-extrabold">
                GALAXYHUB
              </span>
            </div>

            <div className="w-full max-w-[480px] comic-panel-cream halftone-light p-7 sm:p-10 space-y-5">
              <div className="space-y-1.5">
                <div className="font-mono text-[11px] font-bold text-[#2D6BFF] tracking-wider uppercase">
                  Halaman Masuk
                </div>
                <h2 className="font-display text-3xl font-extrabold text-[#0B0B10] leading-tight">
                  Masuk ke Akun
                </h2>
                <p className="text-sm text-[#4A463E]">
                  Masuk dengan email &amp; password terverifikasi atau gunakan akun Google Anda.
                </p>
              </div>

              {renderGoogleButton()}

              <div className="flex items-center gap-3 font-mono text-[11px] font-bold text-[#6B6458]">
                <div className="h-[2px] flex-1 bg-[#0B0B10]/20" />
                <span>ATAU MASUK EMAIL</span>
                <div className="h-[2px] flex-1 bg-[#0B0B10]/20" />
              </div>

              <form onSubmit={handlePasswordLogin} className="space-y-3.5">
                <div className="space-y-1">
                  <label htmlFor="login-email" className="block text-xs font-bold text-[#0B0B10]">
                    Email Terverifikasi
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="comic-input-light w-full px-3.5 py-2.5 text-sm font-medium"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="login-pw" className="block text-xs font-bold text-[#0B0B10]">
                    Password
                  </label>
                  <input
                    id="login-pw"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password akun Anda"
                    className="comic-input-light w-full px-3.5 py-2.5 text-sm font-medium"
                    required
                  />
                </div>

                {error && (
                  <div className="border-2 border-[#0B0B10] bg-[#FF4D4D] text-white px-3.5 py-2.5 text-xs font-semibold shadow-[3px_3px_0px_#0B0B10]">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="comic-btn-gold w-full py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>{loading ? 'Masuk...' : 'Masuk Sekarang'}</span>
                </button>
              </form>

              <div className="pt-4 border-t-2 border-[#0B0B10]/15 flex items-center justify-between gap-2 text-xs font-bold text-[#4A463E]">
                <span>Belum punya akun?</span>
                <button
                  type="button"
                  onClick={() => navigateScreen('register')}
                  className="text-[#2D6BFF] underline hover:text-[#0B0B10] cursor-pointer whitespace-nowrap"
                >
                  Daftar Akun Baru
                </button>
              </div>
            </div>

            <div className="text-[11px] font-mono font-bold text-[#F6EFE2]/75">
              By {DEVELOPER.name} ·{' '}
              <a
                href={DEVELOPER.telegram}
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-[#FFC93C]"
              >
                {DEVELOPER.telegramHandle}
              </a>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}

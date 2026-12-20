import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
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
      setError('Password wajib diisi minimal 6 karakter agar Anda tidak perlu minta kode email lagi saat login berikutnya.');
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
        {googleLoading ? 'Menghubungkan...' : 'Masuk dengan Google'}
      </span>
    </button>
  );

  const epCount = serverStatus?.totalEndpoints || 72;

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
            <div className="w-full min-h-[100svh] flex flex-col items-center justify-center py-8 gap-6">
              <div className="w-full max-w-[460px] lg:max-w-[500px] relative min-h-[540px] sm:min-h-[600px] overflow-hidden border-[3px] border-[#0A0A0A] shadow-[10px_10px_0px_#0A0A0A] bg-[#FAF8F3] flex flex-col justify-between">
                <img
                  src={ASSETS.comicAuthPoster}
                  alt="GalaxyHub Japanese Manga Cover"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />

                <div className="relative z-10 p-5 sm:p-6 flex items-center justify-between gap-3">
                  <span className="inline-block bg-[#0A0A0A] text-[#FAF8F3] border-2 border-[#FAF8F3] shadow-[4px_4px_0px_#D61F26] px-3.5 py-1.5 font-display text-base sm:text-lg tracking-tight">
                    GALAXYHUB
                  </span>
                  <span className="manga-stamp px-2.5 py-1 text-xs">VOL. 02</span>
                </div>

                <div className="relative z-10 m-5 sm:m-6 p-5 sm:p-6 bg-[#0A0A0A]/94 border-2 border-[#FAF8F3] shadow-[5px_5px_0px_#D61F26]">
                  <h1 className="font-display text-2xl sm:text-[1.9rem] leading-[1.15] text-[#FAF8F3]">
                    {epCount} Tools Digital &amp; REST API dalam Satu Markas.
                  </h1>
                  <p className="text-xs sm:text-sm text-[#DCDAD2] mt-3 leading-relaxed">
                    AI, Downloader, Search, Islami, Anime, Canvas &amp; Developer Tools. Akun tersimpan permanen dan aman meski Anda logout.
                  </p>
                </div>
              </div>
            </div>

            <div className="w-full max-w-[460px] lg:max-w-[500px] manga-panel p-6 text-center space-y-3">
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
                className="manga-btn-paper w-full py-2.5 px-6 text-xs cursor-pointer"
              >
                Sudah punya akun? Masuk
              </button>
            </div>
          </motion.main>
        )}

        {(screen === 'register' || screen === 'reset') && (
          <motion.section
            key={`screen-${screen}`}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
            className="min-h-[100svh] px-4 py-8 sm:py-12 flex flex-col items-center justify-center gap-4"
          >
            <div className="w-full max-w-[480px] flex items-center justify-between">
              <button
                type="button"
                onClick={() => navigateScreen(screen === 'reset' ? 'login' : 'intro')}
                className="manga-btn-paper px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali</span>
              </button>
              <span className="bg-[#0A0A0A] text-[#FAF8F3] px-2.5 py-1 font-display text-xs shadow-[3px_3px_0px_#D61F26]">
                GALAXYHUB
              </span>
            </div>

            <div className="w-full max-w-[480px] manga-panel screentone-light p-7 sm:p-10 space-y-5">
              <div className="space-y-1.5 bg-[#FFFFFF] p-4 border-2 border-[#0A0A0A]">
                <div className="font-mono text-[11px] font-bold text-[#D61F26] tracking-wider uppercase">
                  {screen === 'reset' ? 'Pemulihan Password' : 'Halaman Pendaftaran'}
                </div>
                <h2 className="font-display text-2xl sm:text-3xl text-[#0A0A0A] leading-tight">
                  {screen === 'reset' ? 'Reset Password' : 'Daftar Akun Baru'}
                </h2>
                <p className="text-xs sm:text-sm text-[#52504A]">
                  {screen === 'reset'
                    ? 'Masukkan email terdaftar untuk menerima kode 6 digit dan membuat password baru.'
                    : 'Akun cukup didaftarkan sekali. Setelah logout, Anda tetap bisa masuk dengan email & password tanpa kehilangan data.'}
                </p>
              </div>

              {screen === 'register' && (
                <>
                  {renderGoogleButton()}
                  <div className="flex items-center gap-3 font-mono text-[11px] font-bold text-[#52504A]">
                    <div className="h-[2px] flex-1 bg-[#0A0A0A]" />
                    <span>ATAU DAFTAR EMAIL</span>
                    <div className="h-[2px] flex-1 bg-[#0A0A0A]" />
                  </div>
                </>
              )}

              <AnimatePresence mode="wait">
                {otpStep === 'email' ? (
                  <motion.form
                    key="otp-email"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16 }}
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
                        <Mail className="w-4 h-4 text-[#0A0A0A]/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                      <div className="border-2 border-[#0A0A0A] bg-[#F2EFE8] px-3.5 py-2.5 text-xs text-[#0A0A0A] leading-relaxed font-medium">
                        Untuk akun yang tersimpan permanen di Cloud tanpa perlu OTP, gunakan tombol <strong>Masuk dengan Google</strong> di atas. (OTP email aktif otomatis saat <code className="font-mono font-bold">RESEND_API_KEY</code> atau <code className="font-mono font-bold">SMTP_*</code> diisi.)
                      </div>
                    )}

                    {error && (
                      <div className="border-2 border-[#0A0A0A] bg-[#D61F26] text-white px-3.5 py-2.5 text-xs font-semibold space-y-2">
                        <div>{error}</div>
                        {accountExistsHint && (
                          <button
                            type="button"
                            onClick={() => navigateScreen('login')}
                            className="bg-white text-[#0A0A0A] border border-[#0A0A0A] px-3 py-1 text-[11px] font-bold cursor-pointer"
                          >
                            Langsung Masuk ke Halaman Login →
                          </button>
                        )}
                      </div>
                    )}
                    {notice && (
                      <div className="border-2 border-[#0A0A0A] bg-[#0A0A0A] text-[#FAF8F3] px-3.5 py-2.5 text-xs font-semibold">
                        {notice}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="manga-btn-crimson w-full py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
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
                    <div className="text-xs font-semibold text-[#0A0A0A] flex items-center justify-between gap-2 bg-[#FFFFFF] px-3 py-2 border-2 border-[#0A0A0A]">
                      <span className="truncate">Ke: {email}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setOtpStep('email');
                          setOtpDigits(['', '', '', '', '', '']);
                          setError('');
                        }}
                        className="text-[#D61F26] underline shrink-0 cursor-pointer"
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
                          className="manga-input h-12 text-center font-mono text-xl font-bold tabular-nums"
                        />
                      ))}
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="otp-pw" className="block text-xs font-bold text-[#0A0A0A]">
                        {screen === 'reset' ? 'Password Baru (Wajib)' : 'Buat Password Login (Wajib)'}
                      </label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-[#0A0A0A]/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                          title={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#52504A] hover:text-[#0A0A0A] transition-colors cursor-pointer"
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
                      <span>{loading ? 'Memeriksa...' : 'Verifikasi & Simpan Akun'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={cooldown > 0 || loading}
                      onClick={() => handleSendOtp(screen === 'reset' ? 'reset' : 'register')}
                      className="w-full text-xs font-bold text-[#0A0A0A] hover:text-[#D61F26] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{cooldown > 0 ? `Kirim ulang dalam ${cooldown}s` : 'Kirim ulang kode'}</span>
                    </button>
                  </motion.form>
                )}
              </AnimatePresence>

              <div className="pt-4 border-t-2 border-[#0A0A0A] flex items-center justify-between gap-2 text-xs font-bold text-[#52504A]">
                <span>Sudah punya akun?</span>
                <button
                  type="button"
                  onClick={() => navigateScreen('login')}
                  className="text-[#0A0A0A] underline hover:text-[#D61F26] cursor-pointer whitespace-nowrap"
                >
                  Masuk ke Akun
                </button>
              </div>
            </div>

            <div className="text-[11px] font-mono font-bold text-[#52504A]">
              By {DEVELOPER.name} ·{' '}
              <a
                href={DEVELOPER.telegram}
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-[#D61F26]"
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
                className="manga-btn-paper px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali</span>
              </button>
              <span className="bg-[#0A0A0A] text-[#FAF8F3] px-2.5 py-1 font-display text-xs shadow-[3px_3px_0px_#D61F26]">
                GALAXYHUB
              </span>
            </div>

            <div className="w-full max-w-[480px] manga-panel screentone-light p-7 sm:p-10 space-y-5">
              <div className="space-y-1.5 bg-[#FFFFFF] p-4 border-2 border-[#0A0A0A]">
                <div className="font-mono text-[11px] font-bold text-[#D61F26] tracking-wider uppercase">
                  Halaman Masuk
                </div>
                <h2 className="font-display text-2xl sm:text-3xl text-[#0A0A0A] leading-tight">
                  Masuk ke Akun
                </h2>
                <p className="text-xs sm:text-sm text-[#52504A]">
                  Data akun tetap tersimpan aman saat logout. Masuk kembali pakai email &amp; password atau Google.
                </p>
              </div>

              {renderGoogleButton()}

              <div className="flex items-center gap-3 font-mono text-[11px] font-bold text-[#52504A]">
                <div className="h-[2px] flex-1 bg-[#0A0A0A]" />
                <span>ATAU MASUK EMAIL</span>
                <div className="h-[2px] flex-1 bg-[#0A0A0A]" />
              </div>

              <form onSubmit={handlePasswordLogin} className="space-y-3.5">
                <div className="space-y-1">
                  <label htmlFor="login-email" className="block text-xs font-bold text-[#0A0A0A]">
                    Email Terverifikasi
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="manga-input w-full px-3.5 py-2.5 text-sm font-medium"
                    required
                  />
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
                    <KeyRound className="w-4 h-4 text-[#0A0A0A]/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                      title={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#52504A] hover:text-[#0A0A0A] transition-colors cursor-pointer"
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
                  <span>{loading ? 'Masuk...' : 'Masuk Sekarang'}</span>
                </button>
              </form>

              <div className="pt-4 border-t-2 border-[#0A0A0A] flex items-center justify-between gap-2 text-xs font-bold text-[#52504A]">
                <span>Belum punya akun?</span>
                <button
                  type="button"
                  onClick={() => navigateScreen('register')}
                  className="text-[#0A0A0A] underline hover:text-[#D61F26] cursor-pointer whitespace-nowrap"
                >
                  Daftar Akun Baru
                </button>
              </div>
            </div>

            <div className="text-[11px] font-mono font-bold text-[#52504A]">
              By {DEVELOPER.name} ·{' '}
              <a
                href={DEVELOPER.telegram}
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-[#D61F26]"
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

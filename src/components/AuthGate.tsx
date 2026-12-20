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
  adminEmail?: string;
  adminPasswordConfigured?: boolean;
}

type Screen = 'intro' | 'register' | 'login' | 'reset' | 'admin-claim';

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
  const [artFailed, setArtFailed] = useState(false);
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
    if (next === 'admin-claim' && serverStatus?.adminEmail) {
      setEmail(serverStatus.adminEmail);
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
      setError(
        'Password wajib diisi minimal 6 karakter agar Anda bisa login kembali tanpa minta kode email lagi.'
      );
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

  const handleAdminClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (password.length < 6) {
      setError('Password Admin minimal 6 karakter.');
      return;
    }
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/admin-claim', {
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
        setError(data.error || 'Gagal mengaktifkan password Admin.');
        return;
      }
      setServerStatus((prev) =>
        prev ? { ...prev, adminPasswordConfigured: true } : prev
      );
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
      className="w-full py-3.5 px-5 bg-[#FFFFFF] border-2 border-[#0A0A0A] text-[#0A0A0A] font-bold text-sm shadow-[4px_4px_0px_#0A0A0A] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[2px_2px_0px_#0A0A0A] transition-all flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60"
    >
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
        />
        <path
          fill="#34A853"
          d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
        />
        <path
          fill="#FBBC05"
          d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
        />
        <path
          fill="#EA4335"
          d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
        />
      </svg>
      <span className="whitespace-nowrap">
        {googleLoading ? 'Menghubungkan...' : 'Lanjutkan dengan Google'}
      </span>
    </button>
  );

  const epCount = serverStatus?.totalEndpoints || 62;
  const adminClaimAvailable = serverStatus && !serverStatus.adminPasswordConfigured;

  return (
    <div className="min-h-[100svh] w-full bg-[#FAF8F3] text-[#0A0A0A] grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left Full-Bleed Coding Illustration Column (Desktop) */}
      <aside className="hidden lg:flex lg:col-span-6 relative bg-[#0A0A0A] border-r-[3px] border-[#0A0A0A] overflow-hidden">
        {!artFailed ? (
          <img
            src={ASSETS.mangaCoderHero}
            alt="Developer sedang coding di malam hari bergaya ilustrasi Manga"
            referrerPolicy="no-referrer"
            onError={() => setArtFailed(true)}
            className="w-full h-full object-cover object-[58%_28%]"
          />
        ) : (
          <div className="w-full h-full screentone-light bg-[#F2EFE8] flex items-center justify-center p-12">
            <div className="font-display text-5xl text-[#0A0A0A]">GALAXYHUB</div>
          </div>
        )}
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#0A0A0A]/55 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#0A0A0A]/90 via-[#0A0A0A]/45 to-transparent pointer-events-none" />

        <div className="absolute top-8 left-9 right-9 flex items-center justify-between text-[#FAF8F3] pointer-events-none">
          <span className="font-display text-lg tracking-wider">GALAXYHUB</span>
          <span className="font-mono text-xs text-[#E5E2D9]">ED. 2026</span>
        </div>

        <div className="absolute bottom-9 left-9 right-9 space-y-2 text-[#FAF8F3] pointer-events-none">
          <p className="font-mono text-xs font-bold text-[#FF6B6B]">
            {DEVELOPER.telegramHandle} · Developer Workspace
          </p>
          <p className="font-display text-2xl xl:text-3xl leading-tight max-w-md">
            REST API cepat &amp; pustaka kode siap salin untuk setiap proyek Anda.
          </p>
        </div>
      </aside>

      {/* Right Focused Action & Auth Column */}
      <div className="lg:col-span-6 flex flex-col justify-between px-6 sm:px-10 lg:px-14 xl:px-20 py-7 sm:py-10 min-h-[100svh] lg:min-h-0">
        {/* Top Wordmark Row */}
        <header className="flex items-center justify-between gap-4 border-b-2 border-[#0A0A0A] pb-4">
          <button
            type="button"
            onClick={() => navigateScreen('intro')}
            className="font-display text-xl tracking-tight text-[#0A0A0A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            GALAXYHUB
          </button>
          <a
            href={DEVELOPER.telegram}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#52504A] hover:text-[#0A0A0A] whitespace-nowrap shrink-0"
          >
            <span>{DEVELOPER.telegramHandle}</span>
            <BadgeCheck className="w-4 h-4 text-[#1D9BF0]" />
          </a>
        </header>

        {/* Mobile Coding Illustration Banner */}
        {screen === 'intro' && !artFailed && (
          <div className="lg:hidden mt-6 aspect-[16/11] w-full overflow-hidden border-[3px] border-[#0A0A0A] shadow-[5px_5px_0px_#0A0A0A] bg-[#0A0A0A]">
            <img
              src={ASSETS.mangaCoderHero}
              alt="Developer sedang coding di malam hari bergaya ilustrasi Manga"
              referrerPolicy="no-referrer"
              onError={() => setArtFailed(true)}
              className="w-full h-full object-cover object-[58%_25%]"
            />
          </div>
        )}

        {/* Active View / Form */}
        <div className="flex-1 flex flex-col justify-center py-8 sm:py-12">
          <AnimatePresence mode="wait">
            {screen === 'intro' && (
              <motion.div
                key="intro"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.18 }}
                className="space-y-8 max-w-md w-full mx-auto lg:mx-0"
              >
                <div className="space-y-3.5">
                  <h1 className="font-display text-4xl sm:text-5xl xl:text-[3.5rem] text-[#0A0A0A] leading-[1.04] tracking-tight">
                    Bangun Lebih Cepat.
                  </h1>
                  <p className="text-sm sm:text-base text-[#3F3D37] leading-[1.68] font-medium">
                    Akses {epCount} endpoint REST API aktif, 215+ code snippet JavaScript &amp; Node.js, dan alat pengujian langsung dalam satu workspace rapi.
                  </p>
                </div>

                {/* Primary Actions */}
                <div className="space-y-3.5">
                  <button
                    type="button"
                    onClick={() => navigateScreen('login')}
                    className="w-full manga-btn-ink py-3.5 px-6 text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <span>Masuk Akun</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateScreen('register')}
                    className="w-full manga-btn-crimson py-3.5 px-6 text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <span>Daftar Akun Baru</span>
                  </button>

                  <div className="flex items-center gap-3 py-1">
                    <span className="h-[1px] flex-1 bg-[#0A0A0A]/20" />
                    <span className="font-mono text-[11px] text-[#52504A]">atau</span>
                    <span className="h-[1px] flex-1 bg-[#0A0A0A]/20" />
                  </div>

                  {renderGoogleButton()}
                </div>

                {/* Clean Unboxed Typographic Spec Strip */}
                <div className="pt-6 border-t-2 border-[#0A0A0A]/15 grid grid-cols-3 gap-4">
                  <div>
                    <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#0A0A0A]">
                      {epCount}
                    </div>
                    <div className="text-xs text-[#52504A] font-semibold">API Gratis</div>
                  </div>
                  <div>
                    <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#D61F26]">
                      215+
                    </div>
                    <div className="text-xs text-[#52504A] font-semibold">Code Snippet</div>
                  </div>
                  <div>
                    <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#0A0A0A]">
                      10
                    </div>
                    <div className="text-xs text-[#52504A] font-semibold">Kategori</div>
                  </div>
                </div>
              </motion.div>
            )}

            {screen === 'login' && (
              <motion.div
                key="login"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.18 }}
                className="space-y-6 max-w-md w-full mx-auto lg:mx-0"
              >
                <button
                  type="button"
                  onClick={() => navigateScreen('intro')}
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#52504A] hover:text-[#0A0A0A] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali</span>
                </button>

                <div className="space-y-1.5">
                  <h2 className="font-display text-3xl text-[#0A0A0A]">Masuk Akun</h2>
                  <p className="text-xs sm:text-sm text-[#52504A] font-medium">
                    Data akun tersimpan permanen di server dan tidak hilang saat logout maupun ganti Mode Desktop.
                  </p>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="border-2 border-[#0A0A0A] bg-[#D61F26] text-white px-4 py-3 text-xs font-bold leading-relaxed"
                  >
                    {error}
                  </div>
                )}

                {renderGoogleButton()}

                <div className="flex items-center gap-3">
                  <span className="h-[1px] flex-1 bg-[#0A0A0A]/20" />
                  <span className="font-mono text-[11px] text-[#52504A]">atau dengan email</span>
                  <span className="h-[1px] flex-1 bg-[#0A0A0A]/20" />
                </div>

                <form onSubmit={handlePasswordLogin} className="space-y-4">
                  <div className="space-y-1">
                    <label htmlFor="login-email" className="text-xs font-bold text-[#0A0A0A] block">
                      Email
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@email.com"
                      className="manga-input w-full px-3.5 py-2.5 text-sm font-medium"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label htmlFor="login-pw" className="text-xs font-bold text-[#0A0A0A]">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => navigateScreen('reset')}
                        className="font-mono text-[11px] font-bold text-[#D61F26] hover:underline cursor-pointer"
                      >
                        Lupa password?
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        id="login-pw"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="manga-input w-full pl-3.5 pr-11 py-2.5 text-sm font-medium"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#0A0A0A] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full manga-btn-ink py-3 text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>{loading ? 'Memeriksa...' : 'Masuk Sekarang'}</span>
                  </button>
                </form>

                {adminClaimAvailable && (
                  <div className="pt-3 border-t border-[#0A0A0A]/15 flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#52504A] font-medium">Pemilik website?</span>
                    <button
                      type="button"
                      onClick={() => navigateScreen('admin-claim')}
                      className="inline-flex items-center gap-1 font-mono font-bold text-[#D61F26] hover:underline cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Aktivasi Admin Pertama Kali</span>
                    </button>
                  </div>
                )}

                <p className="text-xs text-[#52504A] font-medium">
                  Belum punya akun?{' '}
                  <button
                    type="button"
                    onClick={() => navigateScreen('register')}
                    className="font-bold text-[#0A0A0A] underline underline-offset-4 hover:text-[#D61F26] cursor-pointer"
                  >
                    Daftar Akun Baru
                  </button>
                </p>
              </motion.div>
            )}

            {screen === 'admin-claim' && (
              <motion.div
                key="admin-claim"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.18 }}
                className="space-y-6 max-w-md w-full mx-auto lg:mx-0"
              >
                <button
                  type="button"
                  onClick={() => navigateScreen('login')}
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#52504A] hover:text-[#0A0A0A] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali ke Login</span>
                </button>

                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#D61F26]">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Setup Satu Kali · Owner</span>
                  </div>
                  <h2 className="font-display text-3xl text-[#0A0A0A]">Aktivasi Password Admin</h2>
                  <p className="text-xs sm:text-sm text-[#52504A] font-medium leading-relaxed">
                    Atur password Admin untuk email pemilik website. Password langsung dienkripsi dan disimpan permanen di database server, lalu halaman ini terkunci otomatis.
                  </p>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="border-2 border-[#0A0A0A] bg-[#D61F26] text-white px-4 py-3 text-xs font-bold leading-relaxed"
                  >
                    {error}
                  </div>
                )}

                <form onSubmit={handleAdminClaim} className="space-y-4">
                  <div className="space-y-1">
                    <label htmlFor="claim-email" className="text-xs font-bold text-[#0A0A0A] block">
                      Email Pemilik
                    </label>
                    <input
                      id="claim-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="wahyuramadhandev@gmail.com"
                      className="manga-input w-full px-3.5 py-2.5 text-sm font-medium"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="claim-pw" className="text-xs font-bold text-[#0A0A0A] block">
                      Password Admin Pilihan Anda
                    </label>
                    <div className="relative">
                      <input
                        id="claim-pw"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="manga-input w-full pl-3.5 pr-11 py-2.5 text-sm font-medium"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#0A0A0A] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full manga-btn-crimson py-3 text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{loading ? 'Menyimpan...' : 'Aktifkan & Masuk sebagai Admin'}</span>
                  </button>
                </form>
              </motion.div>
            )}

            {(screen === 'register' || screen === 'reset') && (
              <motion.div
                key={screen}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.18 }}
                className="space-y-6 max-w-md w-full mx-auto lg:mx-0"
              >
                <button
                  type="button"
                  onClick={() => navigateScreen(screen === 'reset' ? 'login' : 'intro')}
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#52504A] hover:text-[#0A0A0A] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali</span>
                </button>

                <div className="space-y-1.5">
                  <h2 className="font-display text-3xl text-[#0A0A0A]">
                    {screen === 'register' ? 'Daftar Akun Baru' : 'Reset Password'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#52504A] font-medium">
                    {screen === 'register'
                      ? 'Verifikasi email satu kali, selanjutnya cukup login dengan email & password.'
                      : 'Kirim kode 6 digit ke email terdaftar Anda untuk membuat password baru.'}
                  </p>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="border-2 border-[#0A0A0A] bg-[#D61F26] text-white px-4 py-3 text-xs font-bold leading-relaxed space-y-2"
                  >
                    <div>{error}</div>
                    {accountExistsHint && (
                      <button
                        type="button"
                        onClick={() => navigateScreen('login')}
                        className="bg-white text-[#0A0A0A] border border-[#0A0A0A] px-3 py-1 text-[11px] font-bold cursor-pointer"
                      >
                        Pindah ke Halaman Login
                      </button>
                    )}
                  </div>
                )}

                {notice && (
                  <div className="border-2 border-[#0A0A0A] bg-[#0F7B53] text-white px-4 py-3 text-xs font-bold leading-relaxed">
                    {notice}
                  </div>
                )}

                {otpStep === 'email' ? (
                  <form onSubmit={(e) => handleSendOtp(screen, e)} className="space-y-4">
                    <input
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={honeypot}
                      onChange={(e) => setHoneypot(e.target.value)}
                      className="hidden"
                      aria-hidden="true"
                    />
                    {screen === 'register' && (
                      <div className="space-y-1">
                        <label htmlFor="otp-name" className="text-xs font-bold text-[#0A0A0A] block">
                          Nama Lengkap
                        </label>
                        <input
                          id="otp-name"
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Nama panggilan Anda"
                          className="manga-input w-full px-3.5 py-2.5 text-sm font-medium"
                        />
                      </div>
                    )}

                    <div className="space-y-1">
                      <label htmlFor="otp-email" className="text-xs font-bold text-[#0A0A0A] block">
                        Email
                      </label>
                      <input
                        id="otp-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@email.com"
                        className="manga-input w-full px-3.5 py-2.5 text-sm font-medium"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={loading || cooldown > 0}
                      className="w-full manga-btn-crimson py-3 text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <Mail className="w-4 h-4" />
                      <span>
                        {loading
                          ? 'Mengirim kode...'
                          : cooldown > 0
                          ? `Kirim ulang (${cooldown}d)`
                          : 'Kirim Kode Verifikasi'}
                      </span>
                    </button>

                    {screen === 'register' && (
                      <>
                        <div className="flex items-center gap-3 py-1">
                          <span className="h-[1px] flex-1 bg-[#0A0A0A]/20" />
                          <span className="font-mono text-[11px] text-[#52504A]">lebih cepat</span>
                          <span className="h-[1px] flex-1 bg-[#0A0A0A]/20" />
                        </div>
                        {renderGoogleButton()}
                      </>
                    )}
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[#0A0A0A] block">
                        Kode 6 Digit ({email})
                      </label>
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
                            className="manga-input h-12 text-center font-mono text-lg font-bold"
                          />
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="otp-pw" className="text-xs font-bold text-[#0A0A0A] block">
                        {screen === 'register' ? 'Buat Password Baru' : 'Password Baru'}
                      </label>
                      <div className="relative">
                        <input
                          id="otp-pw"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Minimal 6 karakter"
                          className="manga-input w-full pl-3.5 pr-11 py-2.5 text-sm font-medium"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((s) => !s)}
                          aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#0A0A0A] cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full manga-btn-crimson py-3 text-sm cursor-pointer disabled:opacity-60"
                    >
                      {loading ? 'Memverifikasi...' : 'Verifikasi & Masuk'}
                    </button>

                    <button
                      type="button"
                      disabled={cooldown > 0 || loading}
                      onClick={() => handleSendOtp(screen)}
                      className="w-full manga-btn-paper py-2.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{cooldown > 0 ? `Kirim ulang dalam ${cooldown} detik` : 'Kirim ulang kode'}</span>
                    </button>
                  </form>
                )}

                {screen === 'register' && (
                  <p className="text-xs text-[#52504A] font-medium">
                    Sudah punya akun?{' '}
                    <button
                      type="button"
                      onClick={() => navigateScreen('login')}
                      className="font-bold text-[#0A0A0A] underline underline-offset-4 hover:text-[#D61F26] cursor-pointer"
                    >
                      Masuk Akun
                    </button>
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Quiet Editorial Footer */}
        <footer className="pt-4 border-t border-[#0A0A0A]/15 flex items-center justify-between gap-3 text-xs text-[#52504A] font-medium">
          <span>© 2026 {DEVELOPER.name}</span>
          <span>API &amp; Snippet Hub</span>
        </footer>
      </div>
    </div>
  );
}

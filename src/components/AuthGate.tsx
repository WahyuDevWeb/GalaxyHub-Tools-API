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
import {
  formatGoogleAuthError,
  signInWithGoogle,
  signInWithGoogleRedirect,
} from '../firebase';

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
  const [registerMode, setRegisterMode] = useState<'password' | 'otp'>('password');
  const [otpStep, setOtpStep] = useState<'email' | 'code'>('email');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [honeypot, setHoneypot] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googlePopupBlocked, setGooglePopupBlocked] = useState(false);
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

  const safeReadJson = async (resp: Response): Promise<Record<string, any> | null> => {
    const contentType = resp.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return null;
    }
    try {
      return (await resp.json()) as Record<string, any>;
    } catch {
      return null;
    }
  };

  const formatNonJsonError = (resp: Response): string => {
    if (resp.status >= 500) {
      return `Server API sedang bermasalah (HTTP ${resp.status}). Jika baru deploy ke Vercel, tunggu build selesai atau periksa log Functions Vercel.`;
    }
    return `Respons server tidak valid (HTTP ${resp.status}).`;
  };

  const navigateScreen = (next: Screen) => {
    setError('');
    setNotice('');
    setGooglePopupBlocked(false);
    setAccountExistsHint(false);
    setShowPassword(false);
    if (next === 'register' || next === 'reset') {
      setOtpStep('email');
      setOtpDigits(['', '', '', '', '', '']);
      if (next === 'register') setRegisterMode('password');
    }
    if (next === 'admin-claim' && serverStatus?.adminEmail) {
      setEmail(serverStatus.adminEmail);
    }
    setScreen(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleEmailRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setAccountExistsHint(false);
    if (!email.trim() || !email.includes('@')) {
      setError('Masukkan alamat email yang valid.');
      return;
    }
    if (password.length < 6) {
      setError('Password minimal 6 karakter.');
      return;
    }
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/register', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'GalaxyHub',
        },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          website: honeypot,
        }),
      });
      const data = await safeReadJson(resp);
      if (!data) {
        setError(formatNonJsonError(resp));
        return;
      }
      if (!resp.ok) {
        if (data.code === 'ACCOUNT_EXISTS' || data.code === 'ADMIN_EMAIL_RESERVED') {
          setAccountExistsHint(true);
        }
        setError(data.error || 'Gagal mendaftarkan akun.');
        return;
      }
      onEmailAuthenticated(data.token, data.user);
    } catch {
      setError('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
    } finally {
      setLoading(false);
    }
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
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'GalaxyHub',
        },
        body: JSON.stringify({
          email: email.trim(),
          name: name.trim(),
          website: honeypot,
          purpose,
        }),
      });
      const data = await safeReadJson(resp);
      if (!data) {
        setError(formatNonJsonError(resp));
        return;
      }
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
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'GalaxyHub',
        },
        body: JSON.stringify({
          email: email.trim(),
          code,
          name: name.trim(),
          password,
          website: honeypot,
        }),
      });
      const data = await safeReadJson(resp);
      if (!data) {
        setError(formatNonJsonError(resp));
        return;
      }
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
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'GalaxyHub',
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });
      const data = await safeReadJson(resp);
      if (!data) {
        setError(formatNonJsonError(resp));
        return;
      }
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
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'GalaxyHub',
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });
      const data = await safeReadJson(resp);
      if (!data) {
        setError(formatNonJsonError(resp));
        return;
      }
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
    setGooglePopupBlocked(false);
    setGoogleLoading(true);
    try {
      const fbUser = await signInWithGoogle();
      const idToken = await fbUser.getIdToken();
      const resp = await fetch('/api/auth/google', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'GalaxyHub',
        },
        body: JSON.stringify({ idToken }),
      });
      const data = await safeReadJson(resp);
      if (!data) {
        setError(formatNonJsonError(resp));
        return;
      }
      if (!resp.ok || !data?.user || !data?.token) {
        setError(data?.error || 'Gagal menyimpan sesi login Google di server. Silakan coba lagi.');
        return;
      }
      onEmailAuthenticated(data.token, data.user);
    } catch (err) {
      const info = formatGoogleAuthError(err);
      if (info.canRedirect) {
        setGooglePopupBlocked(true);
      }
      if (info.silent) {
        setNotice(info.message);
      } else {
        setError(info.message);
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleGoogleRedirect = async () => {
    setError('');
    setNotice('Mengarahkan ke halaman login Google...');
    setGoogleLoading(true);
    try {
      await signInWithGoogleRedirect();
    } catch (err) {
      const info = formatGoogleAuthError(err);
      setNotice('');
      setError(info.message);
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
    <div className="space-y-2.5">
      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={googleLoading}
        className="w-full py-3.5 px-5 bg-[#FFFFFF] border border-[#0A0A0A]/25 hover:border-[#0A0A0A] text-[#0A0A0A] font-semibold text-sm transition-colors flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60"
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

      {googlePopupBlocked && (
        <button
          type="button"
          onClick={handleGoogleRedirect}
          disabled={googleLoading}
          className="w-full py-2.5 px-4 bg-[#0A0A0A] hover:bg-[#1E1E1E] text-[#FAF8F3] font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Buka Login Google (Mode Redirect)</span>
        </button>
      )}
    </div>
  );

  const epCount = serverStatus?.totalEndpoints || 44;
  const adminClaimAvailable = serverStatus && !serverStatus.adminPasswordConfigured;

  return (
    <div className="min-h-[100svh] w-full bg-[#FAF8F3] text-[#0A0A0A] grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left Full-Bleed Manga Comic Cover Column (Desktop) */}
      <aside className="hidden lg:block lg:col-span-6 xl:col-span-7 relative bg-[#0A0A0A] border-r-[3px] border-[#0A0A0A] overflow-hidden">
        {!artFailed ? (
          <img
            src={ASSETS.mangaComicCoverCoder}
            alt="Ilustrasi komik Manga developer coding dengan panel dinamis"
            loading="eager"
            decoding="sync"
            onError={() => setArtFailed(true)}
            className="w-full h-full object-cover object-[50%_26%]"
          />
        ) : (
          <div className="w-full h-full screentone-light bg-[#F2EFE8] flex items-center justify-center p-12">
            <div className="font-display text-5xl text-[#0A0A0A]">GALAXYHUB</div>
          </div>
        )}

        {/* Editorial Atmospheric Vignettes for Readable Overlay */}
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#0A0A0A]/80 via-[#0A0A0A]/35 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-[#0A0A0A]/92 via-[#0A0A0A]/55 to-transparent pointer-events-none" />

        {/* Quiet Top-Left Wordmark */}
        <div className="absolute top-8 left-9 right-9 flex items-center justify-between text-[#FAF8F3] pointer-events-none">
          <span className="font-display text-lg tracking-wider">GALAXYHUB</span>
          <span className="font-mono text-[11px] font-bold tracking-wider text-white/85">VOL. 01</span>
        </div>

        {/* Minimal Editorial Caption at Bottom */}
        <div className="absolute bottom-9 left-9 right-9 space-y-2 text-[#FAF8F3] pointer-events-none max-w-xl">
          <p className="font-mono text-xs font-bold text-[#FF6B6B]">
            REST API Hub · Code Snippet Library · Bot Playground
          </p>
          <p className="font-display text-3xl xl:text-[2.5rem] leading-[1.08] tracking-tight text-white">
            Dirancang untuk Developer yang Bergerak Cepat.
          </p>
        </div>
      </aside>

      {/* Right Clean Editorial Auth Surface */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between px-6 sm:px-10 lg:px-12 xl:px-16 py-7 sm:py-9 min-h-[100svh] lg:min-h-0 bg-[#FAF8F3]">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-4 border-b border-[#0A0A0A]/12 pb-4">
          <button
            type="button"
            onClick={() => navigateScreen('intro')}
            className="font-display text-lg tracking-tight text-[#0A0A0A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            GALAXYHUB
          </button>
          <a
            href={DEVELOPER.telegram}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#52504A] hover:text-[#0A0A0A] transition-colors whitespace-nowrap shrink-0"
          >
            <span>{DEVELOPER.telegramHandle}</span>
            <BadgeCheck className="w-4 h-4 text-[#1D9BF0]" />
          </a>
        </header>

        {/* Mobile Manga Comic Cover Banner */}
        {screen === 'intro' && !artFailed && (
          <div className="lg:hidden mt-6 aspect-[4/3] w-full overflow-hidden border-[3px] border-[#0A0A0A] shadow-[5px_5px_0px_#D61F26] bg-[#0A0A0A] relative">
            <img
              src={ASSETS.mangaComicCoverCoder}
              alt="Ilustrasi komik Manga developer coding dengan panel dinamis"
              loading="eager"
              decoding="sync"
              onError={() => setArtFailed(true)}
              className="w-full h-full object-cover object-[50%_22%]"
            />
            <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 to-transparent pointer-events-none" />
            <div className="absolute bottom-3 left-4 font-mono text-[11px] font-bold text-white/95 pointer-events-none">
              REST API Aktif · Kode Bot WA Gratis
            </div>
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
                className="space-y-8 max-w-sm w-full mx-auto lg:mx-0"
              >
                <div className="space-y-3">
                  <h1 className="font-display text-4xl sm:text-[2.75rem] text-[#0A0A0A] leading-[1.06] tracking-tight">
                    Bangun Lebih Cepat.
                  </h1>
                  <p className="text-sm text-[#4A4842] leading-[1.7] font-medium">
                    Akses {epCount} REST API aktif terverifikasi dan ratusan kode Bot WhatsApp &amp; scraper siap salin dalam satu menu Tools. 100% gratis tanpa API key berbayar.
                  </p>
                </div>

                {/* Error / Notice Banner */}
                {error && (
                  <div
                    role="alert"
                    className="border border-[#D61F26] bg-[#D61F26]/10 text-[#9B151B] px-4 py-3 text-xs font-semibold leading-relaxed"
                  >
                    {error}
                  </div>
                )}
                {!error && notice && (
                  <div
                    role="status"
                    className="border border-[#0A0A0A]/25 bg-white text-[#0A0A0A] px-4 py-3 text-xs font-medium leading-relaxed"
                  >
                    {notice}
                  </div>
                )}

                {/* Primary Actions */}
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => navigateScreen('login')}
                    className="w-full bg-[#0A0A0A] hover:bg-[#1E1E1E] text-[#FAF8F3] font-semibold text-sm py-3.5 px-6 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <span>Masuk Akun</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateScreen('register')}
                    className="w-full bg-[#D61F26] hover:bg-[#B8191F] text-white font-semibold text-sm py-3.5 px-6 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <span>Daftar Akun Baru</span>
                  </button>

                  <div className="flex items-center gap-3 py-1.5">
                    <span className="h-[1px] flex-1 bg-[#0A0A0A]/12" />
                    <span className="text-[11px] text-[#6A6760] font-medium">atau</span>
                    <span className="h-[1px] flex-1 bg-[#0A0A0A]/12" />
                  </div>

                  {renderGoogleButton()}
                </div>

                {/* Clean Hairline Spec Row */}
                <div className="pt-6 border-t border-[#0A0A0A]/12 grid grid-cols-3 gap-4">
                  <div>
                    <div className="font-mono text-2xl font-bold tabular-nums text-[#0A0A0A]">
                      {epCount}
                    </div>
                    <div className="text-[11px] text-[#5C5A54] font-medium mt-0.5">API Gratis</div>
                  </div>
                  <div>
                    <div className="font-mono text-2xl font-bold tabular-nums text-[#D61F26]">
                      215+
                    </div>
                    <div className="text-[11px] text-[#5C5A54] font-medium mt-0.5">Kode Bot WA</div>
                  </div>
                  <div>
                    <div className="font-mono text-2xl font-bold tabular-nums text-[#0A0A0A]">
                      9
                    </div>
                    <div className="text-[11px] text-[#5C5A54] font-medium mt-0.5">Kategori</div>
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
                className="space-y-6 max-w-sm w-full mx-auto lg:mx-0"
              >
                <button
                  type="button"
                  onClick={() => navigateScreen('intro')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C5A54] hover:text-[#0A0A0A] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali</span>
                </button>

                <div className="space-y-1.5">
                  <h2 className="font-display text-3xl text-[#0A0A0A]">Masuk Akun</h2>
                  <p className="text-xs text-[#5C5A54] leading-relaxed">
                    Data tersimpan permanen di server dan tidak hilang saat logout maupun ganti Mode Desktop.
                  </p>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="border border-[#D61F26] bg-[#D61F26]/10 text-[#9B151B] px-4 py-3 text-xs font-semibold leading-relaxed"
                  >
                    {error}
                  </div>
                )}
                {!error && notice && (
                  <div
                    role="status"
                    className="border border-[#0A0A0A]/25 bg-white text-[#0A0A0A] px-4 py-3 text-xs font-medium leading-relaxed"
                  >
                    {notice}
                  </div>
                )}

                {renderGoogleButton()}

                <div className="flex items-center gap-3">
                  <span className="h-[1px] flex-1 bg-[#0A0A0A]/12" />
                  <span className="text-[11px] text-[#6A6760] font-medium">atau dengan email</span>
                  <span className="h-[1px] flex-1 bg-[#0A0A0A]/12" />
                </div>

                <form onSubmit={handlePasswordLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="login-email" className="text-xs font-semibold text-[#0A0A0A] block">
                      Email
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@email.com"
                      className="w-full px-3.5 py-2.5 bg-white border border-[#0A0A0A]/25 focus:border-[#0A0A0A] focus:outline-none text-sm font-medium transition-colors"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor="login-pw" className="text-xs font-semibold text-[#0A0A0A]">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => navigateScreen('reset')}
                        className="text-[11px] font-semibold text-[#D61F26] hover:underline cursor-pointer"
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
                        className="w-full pl-3.5 pr-11 py-2.5 bg-white border border-[#0A0A0A]/25 focus:border-[#0A0A0A] focus:outline-none text-sm font-medium transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5C5A54] hover:text-[#0A0A0A] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-[#0A0A0A] hover:bg-[#1E1E1E] text-[#FAF8F3] font-semibold text-sm py-3 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>{loading ? 'Memeriksa...' : 'Masuk Sekarang'}</span>
                  </button>
                </form>

                {adminClaimAvailable && (
                  <div className="pt-3 border-t border-[#0A0A0A]/12 flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#5C5A54]">Pemilik website?</span>
                    <button
                      type="button"
                      onClick={() => navigateScreen('admin-claim')}
                      className="inline-flex items-center gap-1 font-semibold text-[#D61F26] hover:underline cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Aktivasi Admin Pertama Kali</span>
                    </button>
                  </div>
                )}

                <p className="text-xs text-[#5C5A54]">
                  Belum punya akun?{' '}
                  <button
                    type="button"
                    onClick={() => navigateScreen('register')}
                    className="font-semibold text-[#0A0A0A] underline underline-offset-4 hover:text-[#D61F26] cursor-pointer"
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
                className="space-y-6 max-w-sm w-full mx-auto lg:mx-0"
              >
                <button
                  type="button"
                  onClick={() => navigateScreen('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C5A54] hover:text-[#0A0A0A] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali ke Login</span>
                </button>

                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D61F26]">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Setup Satu Kali · Owner</span>
                  </div>
                  <h2 className="font-display text-3xl text-[#0A0A0A]">Aktivasi Password Admin</h2>
                  <p className="text-xs text-[#5C5A54] leading-relaxed">
                    Tetapkan password Admin untuk email pemilik website. Password langsung dienkripsi dan disimpan permanen di database server, lalu halaman ini terkunci otomatis.
                  </p>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="border border-[#D61F26] bg-[#D61F26]/10 text-[#9B151B] px-4 py-3 text-xs font-semibold leading-relaxed"
                  >
                    {error}
                  </div>
                )}

                <form onSubmit={handleAdminClaim} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="claim-email" className="text-xs font-semibold text-[#0A0A0A] block">
                      Email Pemilik
                    </label>
                    <input
                      id="claim-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="wahyuramadhandev@gmail.com"
                      className="w-full px-3.5 py-2.5 bg-white border border-[#0A0A0A]/25 focus:border-[#0A0A0A] focus:outline-none text-sm font-medium"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="claim-pw" className="text-xs font-semibold text-[#0A0A0A] block">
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
                        className="w-full pl-3.5 pr-11 py-2.5 bg-white border border-[#0A0A0A]/25 focus:border-[#0A0A0A] focus:outline-none text-sm font-medium"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5C5A54] hover:text-[#0A0A0A] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-[#D61F26] hover:bg-[#B8191F] text-white font-semibold text-sm py-3 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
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
                className="space-y-6 max-w-sm w-full mx-auto lg:mx-0"
              >
                <button
                  type="button"
                  onClick={() => navigateScreen(screen === 'reset' ? 'login' : 'intro')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C5A54] hover:text-[#0A0A0A] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali</span>
                </button>

                <div className="space-y-1.5">
                  <h2 className="font-display text-3xl text-[#0A0A0A]">
                    {screen === 'register' ? 'Daftar Akun Baru' : 'Reset Password'}
                  </h2>
                  <p className="text-xs text-[#5C5A54] leading-relaxed">
                    {screen === 'register'
                      ? 'Pilih daftar langsung dengan Email & Password atau masuk cepat memakai akun Google.'
                      : 'Kirim kode 6 digit ke email terdaftar Anda untuk membuat password baru.'}
                  </p>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="border border-[#D61F26] bg-[#D61F26]/10 text-[#9B151B] px-4 py-3 text-xs font-semibold leading-relaxed space-y-2"
                  >
                    <div>{error}</div>
                    {accountExistsHint && (
                      <button
                        type="button"
                        onClick={() => navigateScreen('login')}
                        className="bg-[#0A0A0A] text-white px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
                      >
                        Pindah ke Halaman Login
                      </button>
                    )}
                  </div>
                )}

                {notice && (
                  <div className="border border-[#0F7B53] bg-[#0F7B53]/10 text-[#0A593C] px-4 py-3 text-xs font-semibold leading-relaxed">
                    {notice}
                  </div>
                )}

                {screen === 'register' && registerMode === 'password' ? (
                  <form onSubmit={handleEmailRegister} className="space-y-4">
                    <input
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={honeypot}
                      onChange={(e) => setHoneypot(e.target.value)}
                      className="hidden"
                      aria-hidden="true"
                    />
                    <div className="space-y-1.5">
                      <label htmlFor="reg-name" className="text-xs font-semibold text-[#0A0A0A] block">
                        Nama Lengkap
                      </label>
                      <input
                        id="reg-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Nama panggilan Anda"
                        className="w-full px-3.5 py-2.5 bg-white border border-[#0A0A0A]/25 focus:border-[#0A0A0A] focus:outline-none text-sm font-medium"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="reg-email" className="text-xs font-semibold text-[#0A0A0A] block">
                        Email
                      </label>
                      <input
                        id="reg-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@email.com"
                        className="w-full px-3.5 py-2.5 bg-white border border-[#0A0A0A]/25 focus:border-[#0A0A0A] focus:outline-none text-sm font-medium"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="reg-pw" className="text-xs font-semibold text-[#0A0A0A] block">
                        Password
                      </label>
                      <div className="relative">
                        <input
                          id="reg-pw"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Minimal 6 karakter"
                          className="w-full pl-3.5 pr-11 py-2.5 bg-white border border-[#0A0A0A]/25 focus:border-[#0A0A0A] focus:outline-none text-sm font-medium"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((s) => !s)}
                          aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5C5A54] hover:text-[#0A0A0A] cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full bg-[#D61F26] hover:bg-[#B8191F] text-white font-semibold text-sm py-3 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <KeyRound className="w-4 h-4" />
                      <span>{loading ? 'Mendaftarkan...' : 'Daftar dengan Email'}</span>
                    </button>

                    {serverStatus?.emailProviderConfigured && (
                      <button
                        type="button"
                        onClick={() => {
                          setError('');
                          setNotice('');
                          setRegisterMode('otp');
                          setOtpStep('email');
                        }}
                        className="w-full text-[11px] font-semibold text-[#5C5A54] hover:text-[#0A0A0A] underline underline-offset-4 cursor-pointer"
                      >
                        Daftar menggunakan kode OTP email
                      </button>
                    )}

                    <div className="flex items-center gap-3 py-1">
                      <span className="h-[1px] flex-1 bg-[#0A0A0A]/12" />
                      <span className="text-[11px] text-[#6A6760] font-medium">atau</span>
                      <span className="h-[1px] flex-1 bg-[#0A0A0A]/12" />
                    </div>
                    {renderGoogleButton()}
                  </form>
                ) : otpStep === 'email' ? (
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
                      <div className="space-y-1.5">
                        <label htmlFor="otp-name" className="text-xs font-semibold text-[#0A0A0A] block">
                          Nama Lengkap
                        </label>
                        <input
                          id="otp-name"
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Nama panggilan Anda"
                          className="w-full px-3.5 py-2.5 bg-white border border-[#0A0A0A]/25 focus:border-[#0A0A0A] focus:outline-none text-sm font-medium"
                        />
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label htmlFor="otp-email" className="text-xs font-semibold text-[#0A0A0A] block">
                        Email
                      </label>
                      <input
                        id="otp-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@email.com"
                        className="w-full px-3.5 py-2.5 bg-white border border-[#0A0A0A]/25 focus:border-[#0A0A0A] focus:outline-none text-sm font-medium"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={loading || cooldown > 0}
                      className="w-full bg-[#D61F26] hover:bg-[#B8191F] text-white font-semibold text-sm py-3 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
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
                        <button
                          type="button"
                          onClick={() => {
                            setError('');
                            setNotice('');
                            setRegisterMode('password');
                          }}
                          className="w-full text-[11px] font-semibold text-[#5C5A54] hover:text-[#0A0A0A] underline underline-offset-4 cursor-pointer"
                        >
                          Kembali ke Daftar Email &amp; Password
                        </button>
                        <div className="flex items-center gap-3 py-1">
                          <span className="h-[1px] flex-1 bg-[#0A0A0A]/12" />
                          <span className="text-[11px] text-[#6A6760] font-medium">atau</span>
                          <span className="h-[1px] flex-1 bg-[#0A0A0A]/12" />
                        </div>
                        {renderGoogleButton()}
                      </>
                    )}
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#0A0A0A] block">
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
                            className="h-12 bg-white border border-[#0A0A0A]/25 focus:border-[#0A0A0A] focus:outline-none text-center font-mono text-lg font-bold"
                          />
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="otp-pw" className="text-xs font-semibold text-[#0A0A0A] block">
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
                          className="w-full pl-3.5 pr-11 py-2.5 bg-white border border-[#0A0A0A]/25 focus:border-[#0A0A0A] focus:outline-none text-sm font-medium"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((s) => !s)}
                          aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5C5A54] hover:text-[#0A0A0A] cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full bg-[#D61F26] hover:bg-[#B8191F] text-white font-semibold text-sm py-3 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {loading ? 'Memverifikasi...' : 'Verifikasi & Masuk'}
                    </button>

                    <button
                      type="button"
                      disabled={cooldown > 0 || loading}
                      onClick={() => handleSendOtp(screen)}
                      className="w-full bg-white border border-[#0A0A0A]/25 hover:border-[#0A0A0A] text-[#0A0A0A] font-semibold py-2.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{cooldown > 0 ? `Kirim ulang dalam ${cooldown} detik` : 'Kirim ulang kode'}</span>
                    </button>
                  </form>
                )}

                {screen === 'register' && (
                  <p className="text-xs text-[#5C5A54]">
                    Sudah punya akun?{' '}
                    <button
                      type="button"
                      onClick={() => navigateScreen('login')}
                      className="font-semibold text-[#0A0A0A] underline underline-offset-4 hover:text-[#D61F26] cursor-pointer"
                    >
                      Masuk Akun
                    </button>
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Quiet Footer */}
        <footer className="pt-4 border-t border-[#0A0A0A]/12 flex items-center justify-between gap-3 text-[11px] text-[#6A6760] font-medium">
          <span>© 2026 {DEVELOPER.name}</span>
          <span>Developer API Hub</span>
        </footer>
      </div>
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, KeyRound, Mail, RefreshCw, ShieldCheck, UserCheck } from 'lucide-react';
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
  onGoogleAuthenticated: () => Promise<void>;
}

interface ServerStatus {
  emailProviderConfigured: boolean;
  emailProvider: 'resend' | 'smtp' | 'none';
  geminiConfigured: boolean;
}

export function AuthGate({ onEmailAuthenticated }: AuthGateProps) {
  const [tab, setTab] = useState<'register' | 'login'>('register');
  const [step, setStep] = useState<'email' | 'code'>('email');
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
      setStep('code');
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

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10 md:px-8">
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-5xl glass-panel-strong rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-2xl"
      >
        {/* Left Visual Column */}
        <div className="relative lg:col-span-5 min-h-[240px] lg:min-h-[600px] overflow-hidden flex flex-col justify-between p-8">
          <img
            src={ASSETS.authNebula}
            alt="Neon Galaxy Portal"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(5,7,18,0.45) 0%, rgba(5,7,18,0.62) 55%, rgba(5,7,18,0.9) 100%)',
            }}
          />

          <div className="relative z-10">
            <span className="font-display text-2xl font-bold tracking-tight text-white">
              GalaxyHub
            </span>
          </div>

          <div className="relative z-10 space-y-4">
            <h1 className="font-display text-3xl lg:text-[2.15rem] font-semibold leading-tight text-white">
              Satu Portal untuk 68+ Tools &amp; REST API Cepat
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed max-w-sm">
              Akses downloader, AI Studio, stalker, jadwal sholat, Al-Quran, anime, hingga alat developer dalam antarmuka kaca bertema Neon Galaxy.
            </p>
            <div className="pt-2 flex items-center gap-3 text-xs text-slate-300">
              <span>Verifikasi email asli</span>
              <span aria-hidden="true">·</span>
              <span>Bebas bot</span>
              <span aria-hidden="true">·</span>
              <span>Siap Vercel</span>
            </div>
          </div>
        </div>

        {/* Right Form Column */}
        <div className="lg:col-span-7 p-7 sm:p-10 lg:p-12 flex flex-col justify-center">
          <div className="max-w-md w-full mx-auto space-y-6">
            <div>
              <h2 className="font-display text-2xl font-semibold text-white">
                {tab === 'register' ? 'Daftar & Verifikasi Email' : 'Masuk ke Ruang Kerja'}
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                {tab === 'register'
                  ? 'Konfirmasi identitas asli Anda dengan kode 6 digit dari email atau akun Google.'
                  : 'Gunakan email terverifikasi dan password Anda, atau masuk cepat dengan Google.'}
              </p>
            </div>

            {/* Segmented Tab Switch */}
            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-950/70 border border-slate-800/80">
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setStep('email');
                  setError('');
                  setNotice('');
                }}
                className={`relative py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'register' ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab === 'register' && (
                  <motion.span
                    layoutId="authTabPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-gradient-to-r from-cyan-500/25 to-violet-500/25 border border-cyan-400/35"
                  />
                )}
                <span className="relative z-10">Daftar (Kode Email)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError('');
                  setNotice('');
                }}
                className={`relative py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'login' ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab === 'login' && (
                  <motion.span
                    layoutId="authTabPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-gradient-to-r from-cyan-500/25 to-violet-500/25 border border-cyan-400/35"
                  />
                )}
                <span className="relative z-10">Masuk Password</span>
              </button>
            </div>

            {/* Verified Google Sign-In CTA */}
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={googleLoading}
              className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl bg-white/95 hover:bg-white text-slate-900 font-semibold text-sm transition-transform active:scale-[0.985] cursor-pointer disabled:opacity-60"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
                <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z" />
                <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
              </svg>
              <span>{googleLoading ? 'Menghubungkan ke Google...' : 'Lanjutkan dengan Google Terverifikasi'}</span>
            </button>

            <div className="flex items-center gap-3 text-xs text-slate-500">
              <div className="h-px flex-1 bg-slate-800" />
              <span>atau lewat verifikasi email OTP</span>
              <div className="h-px flex-1 bg-slate-800" />
            </div>

            <AnimatePresence mode="wait">
              {tab === 'register' && step === 'email' && (
                <motion.form
                  key="otp-email"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ duration: 0.2 }}
                  onSubmit={handleSendOtp}
                  className="space-y-4"
                >
                  {/* Hidden honeypot anti-bot field */}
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

                  <div className="space-y-1.5">
                    <label htmlFor="reg-name" className="block text-xs font-medium text-slate-300">
                      Nama Lengkap
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Contoh: Wahyu Ramadhan"
                      className="glass-input w-full rounded-xl px-4 py-2.5 text-sm"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="reg-email" className="block text-xs font-medium text-slate-300">
                      Alamat Email Aktif
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reg-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@email.com"
                        className="glass-input w-full rounded-xl pl-10 pr-4 py-2.5 text-sm"
                        required
                      />
                    </div>
                  </div>

                  {serverStatus && !serverStatus.emailProviderConfigured && (
                    <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 px-3.5 py-2.5 text-xs text-amber-200 leading-relaxed">
                      Server pengiriman OTP email belum aktif di environment ini. Untuk menerima kode asli ke inbox saat di-deploy di GitHub/Vercel, isi <code className="font-mono text-amber-100">RESEND_API_KEY</code> atau <code className="font-mono text-amber-100">SMTP_HOST/USER/PASS</code>. Sementara itu, gunakan tombol Google Terverifikasi di atas untuk masuk langsung.
                    </div>
                  )}

                  {error && (
                    <div className="rounded-xl bg-rose-500/12 border border-rose-400/30 px-3.5 py-2.5 text-xs text-rose-200">
                      {error}
                    </div>
                  )}
                  {notice && (
                    <div className="rounded-xl bg-cyan-500/12 border border-cyan-400/30 px-3.5 py-2.5 text-xs text-cyan-100">
                      {notice}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="neon-cta w-full py-3 px-4 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <span>{loading ? 'Mengirim Kode...' : 'Kirim Kode Verifikasi'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </motion.form>
              )}

              {tab === 'register' && step === 'code' && (
                <motion.form
                  key="otp-verify"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2 }}
                  onSubmit={handleVerifyOtp}
                  className="space-y-4"
                >
                  <div className="text-xs text-slate-300 flex items-center justify-between gap-2">
                    <span className="truncate">Kode dikirim ke <strong className="text-white">{email}</strong></span>
                    <button
                      type="button"
                      onClick={() => {
                        setStep('email');
                        setOtpDigits(['', '', '', '', '', '']);
                        setError('');
                      }}
                      className="text-cyan-300 hover:text-cyan-200 shrink-0 cursor-pointer"
                    >
                      Ubah email
                    </button>
                  </div>

                  <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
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
                        className="glass-input h-12 rounded-xl text-center font-mono text-lg font-semibold tabular-nums"
                      />
                    ))}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="otp-pw" className="block text-xs font-medium text-slate-300">
                      Buat Password Login Berikutnya (Opsional, min. 6 karakter)
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="otp-pw"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="glass-input w-full rounded-xl pl-10 pr-4 py-2.5 text-sm"
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="rounded-xl bg-rose-500/12 border border-rose-400/30 px-3.5 py-2.5 text-xs text-rose-200">
                      {error}
                    </div>
                  )}
                  {notice && (
                    <div className="rounded-xl bg-cyan-500/12 border border-cyan-400/30 px-3.5 py-2.5 text-xs text-cyan-100">
                      {notice}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="neon-cta w-full py-3 px-4 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{loading ? 'Memverifikasi...' : 'Verifikasi & Masuk'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={cooldown > 0 || loading}
                    onClick={() => handleSendOtp()}
                    className="w-full text-xs text-slate-400 hover:text-cyan-300 transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>
                      {cooldown > 0 ? `Kirim ulang dalam ${cooldown} detik` : 'Kirim ulang kode verifikasi'}
                    </span>
                  </button>
                </motion.form>
              )}

              {tab === 'login' && (
                <motion.form
                  key="password-login"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2 }}
                  onSubmit={handlePasswordLogin}
                  className="space-y-4"
                >
                  <div className="space-y-1.5">
                    <label htmlFor="login-email" className="block text-xs font-medium text-slate-300">
                      Email Terverifikasi
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@email.com"
                      className="glass-input w-full rounded-xl px-4 py-2.5 text-sm"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="login-pw" className="block text-xs font-medium text-slate-300">
                      Password
                    </label>
                    <input
                      id="login-pw"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password Anda"
                      className="glass-input w-full rounded-xl px-4 py-2.5 text-sm"
                      required
                    />
                  </div>

                  {error && (
                    <div className="rounded-xl bg-rose-500/12 border border-rose-400/30 px-3.5 py-2.5 text-xs text-rose-200">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="neon-cta w-full py-3 px-4 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>{loading ? 'Memeriksa Akun...' : 'Masuk'}</span>
                  </button>
                </motion.form>
              )}
            </AnimatePresence>

            <div className="pt-2 border-t border-slate-800/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>Oleh {DEVELOPER.name}</span>
              <a
                href={DEVELOPER.telegram}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-400 hover:text-cyan-300 transition-colors"
              >
                Telegram {DEVELOPER.telegramHandle}
              </a>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

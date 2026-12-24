import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ASSETS, DEVELOPER } from '../data/developer';
import {
  formatGoogleAuthError,
  signInWithGoogle,
  signInWithGoogleRedirect,
} from '../firebase';
import { AutoDismissAlert } from './AutoDismissAlert';

const OTP_COOLDOWN_STORAGE = 'gh_otp_cooldowns_v1';

function readStoredCooldownMap(): Record<string, number> {
  try {
    const raw = window.sessionStorage.getItem(OTP_COOLDOWN_STORAGE);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    if (!parsed || typeof parsed !== 'object') return {};
    const now = Date.now();
    const cleaned: Record<string, number> = {};
    for (const [k, until] of Object.entries(parsed)) {
      if (typeof until === 'number' && until > now) {
        cleaned[k] = until;
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

function writeStoredCooldownMap(map: Record<string, number>) {
  try {
    window.sessionStorage.setItem(OTP_COOLDOWN_STORAGE, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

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
  limitBalance?: number;
  totalLimitUsed?: number;
  limitVersion?: number;
  limitUpdatedAt?: number;
  adminOnline24h?: boolean;
  aiAutoReplyEnabled?: boolean;
  role?: 'admin' | 'user';
  isAdmin?: boolean;
}

function isStrictGmailEmail(raw: string): boolean {
  const clean = raw.trim().toLowerCase();
  if (!clean || clean.length > 100) return false;
  if (/[^\x20-\x7e]/.test(clean)) return false;
  const parts = clean.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (domain !== 'gmail.com') return false;
  if (!local || local.includes('+')) return false;
  if (!/^[a-z0-9.]+$/.test(local)) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  const withoutDots = local.replace(/\./g, '');
  if (withoutDots.length < 6 || withoutDots.length > 30) return false;
  return true;
}

export interface PendingGoogleAuth {
  idToken: string;
  email: string;
  name: string;
  otpToken: string;
  cooldownSeconds: number;
  message?: string;
  errorMessage?: string;
  isAdminLogin?: boolean;
}

interface AuthGateProps {
  onEmailAuthenticated: (token: string, user: AuthSessionUser) => void;
  pendingGoogleAuth?: PendingGoogleAuth | null;
  onGooglePopupBusyChange?: (busy: boolean) => void;
  onCancelPendingGoogle?: () => void;
}

interface ServerStatus {
  emailProviderConfigured: boolean;
  emailProvider: 'brevo' | 'none';
  totalEndpoints?: number;
  totalCategories?: number;
  adminEmail?: string;
  adminPasswordConfigured?: boolean;
}

type Screen = 'intro' | 'register' | 'login' | 'admin-login' | 'reset' | 'admin-claim';

export function AuthGate({
  onEmailAuthenticated,
  pendingGoogleAuth = null,
  onGooglePopupBusyChange,
  onCancelPendingGoogle,
}: AuthGateProps) {
  const [screen, setScreen] = useState<Screen>('intro');
  const [otpStep, setOtpStep] = useState<'email' | 'code'>('email');
  const [otpToken, setOtpToken] = useState('');
  const [localGooglePending, setLocalGooglePending] = useState<PendingGoogleAuth | null>(null);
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
  const [topAlert, setTopAlert] = useState<{ key: string; message: string } | null>(null);
  const [cooldownUntilMap, setCooldownUntilMap] = useState<Record<string, number>>(() =>
    typeof window !== 'undefined' ? readStoredCooldownMap() : {}
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [serverStatus, setServerStatus] = useState<ServerStatus | null>(null);
  const [artFailed, setArtFailed] = useState(false);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
  const activeGooglePending = localGooglePending || pendingGoogleAuth || null;

  const recordEmailCooldown = useCallback((rawEmail: string, seconds: number) => {
    const key = rawEmail.trim().toLowerCase();
    if (!key || seconds <= 0) return;
    const now = Date.now();
    const until = now + Math.ceil(seconds) * 1000;
    setNowMs(now);
    setCooldownUntilMap((prev) => {
      const cleaned: Record<string, number> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (v > now) cleaned[k] = v;
      }
      cleaned[key] = Math.max(cleaned[key] || 0, until);
      writeStoredCooldownMap(cleaned);
      return cleaned;
    });
  }, []);

  const getEmailCooldown = useCallback(
    (rawEmail: string): number => {
      const key = rawEmail.trim().toLowerCase();
      if (!key) return 0;
      const until = cooldownUntilMap[key] || 0;
      if (until <= nowMs) return 0;
      return Math.max(0, Math.ceil((until - nowMs) / 1000));
    },
    [cooldownUntilMap, nowMs]
  );

  const emailFormCooldown = getEmailCooldown(email);
  const googleOtpCooldown = activeGooglePending ? getEmailCooldown(activeGooglePending.email) : 0;

  const showTopAnimatedWarning = useCallback((message: string) => {
    setTopAlert({ key: `${Date.now()}:${message}`, message });
  }, []);

  useEffect(() => {
    if (!topAlert) return;
    const t = window.setTimeout(() => setTopAlert(null), 5500);
    return () => window.clearTimeout(t);
  }, [topAlert]);

  useEffect(() => {
    if (pendingGoogleAuth) {
      setOtpDigits(['', '', '', '', '', '']);
      if (pendingGoogleAuth.errorMessage) {
        setError(pendingGoogleAuth.errorMessage);
        setNotice('');
        if (pendingGoogleAuth.errorMessage.includes('@gmail.com') || pendingGoogleAuth.errorMessage.includes('Google asli')) {
          showTopAnimatedWarning(pendingGoogleAuth.errorMessage);
        }
      } else {
        setError('');
        setNotice(
          pendingGoogleAuth.message ||
            `Kode verifikasi 6 digit telah dikirim ke email ${pendingGoogleAuth.email}. Cek inbox atau folder spam.`
        );
      }
      if (pendingGoogleAuth.email && (pendingGoogleAuth.cooldownSeconds || 0) > 0) {
        recordEmailCooldown(pendingGoogleAuth.email, pendingGoogleAuth.cooldownSeconds || 60);
      }
      window.history.pushState({ ghAuthNav: true }, '');
      window.setTimeout(() => otpRefs.current[0]?.focus(), 140);
    }
  }, [pendingGoogleAuth, recordEmailCooldown, showTopAnimatedWarning]);

  useEffect(() => {
    fetch('/api/auth/status')
      .then((r) => r.json())
      .then((d) => setServerStatus(d))
      .catch(() => setServerStatus(null));
  }, []);

  useEffect(() => {
    const hasActiveCooldown = Object.values(cooldownUntilMap).some((until) => until > Date.now());
    if (!hasActiveCooldown) return;
    const t = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      setCooldownUntilMap((prev) => {
        let changed = false;
        const next: Record<string, number> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (v > now) next[k] = v;
          else changed = true;
        }
        if (changed) writeStoredCooldownMap(next);
        return changed ? next : prev;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [cooldownUntilMap]);

  const safeReadJson = async (resp: Response): Promise<Record<string, any> | null> => {
    const contentType = resp.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;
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

  const navigateScreen = useCallback(
    (next: Screen, options?: { fromPopState?: boolean }) => {
      setError('');
      setNotice('');
      setTopAlert(null);
      setGooglePopupBlocked(false);
      setAccountExistsHint(false);
      setShowPassword(false);
      setLocalGooglePending(null);
      if (pendingGoogleAuth) {
        onCancelPendingGoogle?.();
      }
      if (next === 'register' || next === 'reset') {
        setOtpStep('email');
        setOtpToken('');
        setOtpDigits(['', '', '', '', '', '']);
      }
      if ((next === 'admin-claim' || next === 'admin-login') && serverStatus?.adminEmail) {
        setEmail(serverStatus.adminEmail);
      }
      if (!options?.fromPopState && next !== 'intro') {
        window.history.pushState({ ghAuthNav: true, screen: next }, '');
      }
      setScreen(next);
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [pendingGoogleAuth, onCancelPendingGoogle, serverStatus?.adminEmail]
  );

  const authNavStateRef = useRef({
    screen,
    otpStep,
    hasGooglePending: Boolean(activeGooglePending),
  });
  authNavStateRef.current = {
    screen,
    otpStep,
    hasGooglePending: Boolean(activeGooglePending),
  };

  const handleBackNavigation = useCallback(
    (fromPopState = false) => {
      const cur = authNavStateRef.current;
      if (cur.hasGooglePending) {
        setError('');
        setNotice('');
        setTopAlert(null);
        setOtpDigits(['', '', '', '', '', '']);
        setLocalGooglePending(null);
        onCancelPendingGoogle?.();
        return;
      }
      if ((cur.screen === 'register' || cur.screen === 'reset') && cur.otpStep === 'code') {
        setError('');
        setNotice('');
        setTopAlert(null);
        setOtpStep('email');
        setOtpDigits(['', '', '', '', '', '']);
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }
      if (cur.screen === 'reset' || cur.screen === 'admin-claim') {
        navigateScreen('login', { fromPopState });
        return;
      }
      if (cur.screen !== 'intro') {
        navigateScreen('intro', { fromPopState });
      }
    },
    [navigateScreen, onCancelPendingGoogle]
  );

  // Intercept Android/mobile hardware Back button so user navigates step-by-step & never exits site accidentally
  useEffect(() => {
    window.history.pushState({ ghAuthGuard: true }, '');
    const onPopState = () => {
      const cur = authNavStateRef.current;
      if (cur.hasGooglePending || cur.otpStep === 'code' || cur.screen !== 'intro') {
        handleBackNavigation(true);
      } else {
        window.history.pushState({ ghAuthGuard: true }, '');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [handleBackNavigation]);

  const handleSendOtp = async (purpose: 'register' | 'reset', e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    setNotice('');
    setTopAlert(null);
    setAccountExistsHint(false);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Masukkan alamat email yang valid.');
      return;
    }
    if (purpose === 'register' && !isStrictGmailEmail(trimmedEmail)) {
      const msg =
        'Pendaftaran hanya menerima akun Google asli berakhiran @gmail.com yang aktif (tanpa alias "+" atau domain lain).';
      setError(msg);
      showTopAnimatedWarning(msg);
      return;
    }
    const existingCooldown = getEmailCooldown(trimmedEmail);
    if (existingCooldown > 0) {
      setError(`Email ${trimmedEmail} sedang jeda ${existingCooldown} detik. Gunakan email lain atau tunggu sebentar.`);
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
          email: trimmedEmail,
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
        if (data.code === 'ACCOUNT_EXISTS' || data.code === 'ADMIN_EMAIL_RESERVED') {
          setAccountExistsHint(true);
        }
        const errMsg = String(data.error || 'Gagal mengirim kode verifikasi.');
        if (resp.status === 429) {
          const waitSec =
            Number(data.cooldownSeconds) || Number(errMsg.match(/(\d+)\s*detik/)?.[1] || 0);
          if (waitSec > 0) recordEmailCooldown(trimmedEmail, waitSec);
        }
        if (errMsg.includes('@gmail.com') || errMsg.includes('Google asli')) {
          showTopAnimatedWarning(errMsg);
        }
        setError(errMsg);
        return;
      }
      setOtpToken(typeof data.otpToken === 'string' ? data.otpToken : '');
      setOtpDigits(['', '', '', '', '', '']);
      if (otpStep !== 'code') {
        window.history.pushState({ ghAuthNav: true, screen, otpStep: 'code' }, '');
      }
      setOtpStep('code');
      recordEmailCooldown(trimmedEmail, Number(data.cooldownSeconds || 60));
      setNotice(data.message || `Kode verifikasi 6 digit telah dikirim ke email ${trimmedEmail}.`);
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
      setError('Masukkan lengkap 6 digit kode verifikasi.');
      return;
    }
    if (password.length < 6) {
      setError(
        'Password wajib diisi minimal 6 karakter agar Anda bisa login kembali tanpa minta kode lagi.'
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
          otpToken,
          purpose: screen === 'reset' ? 'reset' : 'register',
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
        if (data.code === 'ACCOUNT_EXISTS') {
          setAccountExistsHint(true);
        }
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
      if (screen === 'admin-login' && !data.user?.isAdmin) {
        setError('Akses ditolak! Halaman ini khusus untuk Admin / Pemilik Website.');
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
    onGooglePopupBusyChange?.(true);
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
        body: JSON.stringify({ idToken, website: honeypot }),
      });
      const data = await safeReadJson(resp);
      if (!data) {
        setError(formatNonJsonError(resp));
        return;
      }
      if (data.requiresOtp) {
        const gEmail = String(data.email || fbUser.email || '');
        if (resp.status >= 400 && data.error) {
          const errStr = String(data.error);
          if (resp.status === 429 && gEmail) {
            const waitSec =
              Number(data.cooldownSeconds) || Number(errStr.match(/(\d+)\s*detik/)?.[1] || 0);
            if (waitSec > 0) recordEmailCooldown(gEmail, waitSec);
          }
          if (errStr.includes('@gmail.com') || errStr.includes('Google asli')) {
            showTopAnimatedWarning(errStr);
          }
          setError(errStr);
          return;
        }
        setOtpDigits(['', '', '', '', '', '']);
        if (gEmail && (data.cooldownSeconds || 0) > 0) {
          recordEmailCooldown(gEmail, Number(data.cooldownSeconds || 60));
        }
        setNotice(
          data.message ||
            `Kode verifikasi 6 digit telah dikirim ke email ${gEmail}. Cek inbox atau folder spam.`
        );
        window.history.pushState({ ghAuthNav: true, googleOtp: true }, '');
        setLocalGooglePending({
          idToken,
          email: gEmail,
          name: String(data.name || fbUser.displayName || 'Developer'),
          otpToken: String(data.otpToken || ''),
          cooldownSeconds: Number(data.cooldownSeconds || 60),
          message: typeof data.message === 'string' ? data.message : undefined,
          isAdminLogin: screen === 'admin-login',
        });
        window.setTimeout(() => otpRefs.current[0]?.focus(), 140);
        return;
      }
      if (!resp.ok || !data?.user || !data?.token) {
        const errStr = String(
          data?.error || 'Gagal menyimpan sesi login Google di server. Silakan coba lagi.'
        );
        if (errStr.includes('@gmail.com') || errStr.includes('Google asli')) {
          showTopAnimatedWarning(errStr);
        }
        setError(errStr);
        return;
      }
      if (screen === 'admin-login' && !data.user?.isAdmin) {
        setError('Akun Google ini bukan akun Admin / Pemilik Website. Gunakan email pemilik resmi.');
        return;
      }
      setLocalGooglePending(null);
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
      onGooglePopupBusyChange?.(false);
      setGoogleLoading(false);
    }
  };

  const handleResendGoogleOtp = async () => {
    if (!activeGooglePending) return;
    setError('');
    setNotice('');
    setTopAlert(null);
    const existingCooldown = getEmailCooldown(activeGooglePending.email);
    if (existingCooldown > 0) {
      setError(`Tunggu ${existingCooldown} detik sebelum mengirim ulang kode ke ${activeGooglePending.email}.`);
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
          purpose: 'google-register',
          idToken: activeGooglePending.idToken,
          website: honeypot,
        }),
      });
      const data = await safeReadJson(resp);
      if (!data) {
        setError(formatNonJsonError(resp));
        return;
      }
      if (!resp.ok) {
        const errMsg = String(data.error || 'Gagal mengirim ulang kode verifikasi.');
        if (resp.status === 429) {
          const waitSec =
            Number(data.cooldownSeconds) || Number(errMsg.match(/(\d+)\s*detik/)?.[1] || 0);
          if (waitSec > 0) recordEmailCooldown(activeGooglePending.email, waitSec);
        }
        setError(errMsg);
        return;
      }
      setLocalGooglePending({
        ...activeGooglePending,
        otpToken: String(data.otpToken || activeGooglePending.otpToken),
        cooldownSeconds: Number(data.cooldownSeconds || 60),
        errorMessage: undefined,
      });
      setOtpDigits(['', '', '', '', '', '']);
      recordEmailCooldown(activeGooglePending.email, Number(data.cooldownSeconds || 60));
      setNotice(data.message || `Kode verifikasi baru telah dikirim ke email ${activeGooglePending.email}.`);
      window.setTimeout(() => otpRefs.current[0]?.focus(), 120);
    } catch {
      setError('Gagal menghubungi server. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyGoogleOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGooglePending) return;
    setError('');
    const code = otpDigits.join('');
    if (code.length !== 6) {
      setError('Masukkan lengkap 6 digit kode verifikasi terlebih dahulu.');
      return;
    }
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/google', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'GalaxyHub',
        },
        body: JSON.stringify({
          idToken: activeGooglePending.idToken,
          code,
          otpToken: activeGooglePending.otpToken,
          website: honeypot,
        }),
      });
      const data = await safeReadJson(resp);
      if (!data) {
        setError(formatNonJsonError(resp));
        return;
      }
      if (!resp.ok || !data?.ok || !data?.user || !data?.token) {
        setError(data.error || 'Kode verifikasi tidak valid.');
        return;
      }
      if (activeGooglePending.isAdminLogin && !data.user?.isAdmin) {
        setError('Akun Google ini bukan akun Admin / Pemilik Website.');
        return;
      }
      setLocalGooglePending(null);
      onCancelPendingGoogle?.();
      onEmailAuthenticated(data.token, data.user);
    } catch {
      setError('Gagal memverifikasi kode. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelGoogleOtp = () => {
    handleBackNavigation(false);
  };

  const handleGoogleRedirect = async () => {
    setError('');
    setNotice('Mengarahkan ke halaman login Google...');
    setGoogleLoading(true);
    try {
      window.sessionStorage.removeItem('gh_channel_gate_ok');
    } catch {
      // Ignore storage error
    }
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
      <motion.button
        type="button"
        whileTap={{ scale: 0.96 }}
        onClick={handleGoogleLogin}
        disabled={googleLoading}
        className="w-full manga-btn-paper py-3 px-5 text-sm flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60"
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
      </motion.button>

      {googlePopupBlocked && (
        <motion.button
          type="button"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          whileTap={{ scale: 0.96 }}
          onClick={handleGoogleRedirect}
          disabled={googleLoading}
          className="w-full manga-btn-ink py-2.5 px-4 text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Buka Login Google (Mode Redirect)</span>
        </motion.button>
      )}
    </div>
  );

  const epCount = serverStatus?.totalEndpoints || 154;
  const catCount = serverStatus?.totalCategories || 13;
  const adminClaimAvailable = serverStatus && !serverStatus.adminPasswordConfigured;

  return (
    <div className="min-h-[100svh] w-full bg-[#FAF8F3] screentone-light text-[#0A0A0A] grid grid-cols-1 lg:grid-cols-12 items-stretch relative">
      {/* Animated Floating Top Warning Notification (e.g. non-Gmail registration domain) */}
      <AnimatePresence>
        {topAlert && (
          <motion.div
            key={topAlert.key}
            initial={{ opacity: 0, y: -32, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -26, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 460, damping: 30, mass: 0.7 }}
            role="alert"
            aria-live="assertive"
            className="fixed top-3 inset-x-3 sm:left-1/2 sm:-translate-x-1/2 sm:inset-x-auto sm:w-full sm:max-w-lg z-[100] pointer-events-auto will-change-transform"
          >
            <div className="bg-[#D61F26] text-white border-[3px] border-[#0A0A0A] shadow-[6px_6px_0px_#0A0A0A] px-4 py-3 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#FFD166]" />
                <div className="space-y-0.5 min-w-0">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#FFD166]">
                    PERINGATAN DOMAIN EMAIL
                  </div>
                  <p className="text-xs font-bold leading-snug text-white">
                    {topAlert.message}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTopAlert(null)}
                aria-label="Tutup peringatan"
                className="p-1 text-white/85 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Left Full-Bleed Manga Comic Cover Column (Desktop) — Image untouched! */}
      <aside className="hidden lg:block lg:col-span-6 xl:col-span-7 relative bg-[#0A0A0A] border-r-[4px] border-[#0A0A0A] overflow-hidden">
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

        {/* Bold Manga Cover Corner Frame & Caption Boxes */}
        <div className="absolute inset-0 border-[10px] border-[#0A0A0A]/25 pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#0A0A0A]/90 via-[#0A0A0A]/45 to-transparent pointer-events-none" />

        {/* Top Tankobon Spine Stamps */}
        <div className="absolute top-7 left-7 right-7 flex items-center justify-between pointer-events-none">
          <div className="bg-[#0A0A0A] text-[#FAF8F3] border-[3px] border-[#FAF8F3] shadow-[5px_5px_0px_#D61F26] px-4 py-1.5 font-display text-lg tracking-wider">
            GALAXYHUB
          </div>
          <div className="manga-stamp px-3 py-1 text-xs shadow-[4px_4px_0px_#0A0A0A] -rotate-2">
            VOL. 01 · EDISI MANGA
          </div>
        </div>

        {/* Manga Speech/Narration Caption Box */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 280, damping: 24, delay: 0.12 }}
          className="absolute bottom-8 left-7 right-7 max-w-xl pointer-events-none"
        >
          <div className="bg-[#FAF8F3] text-[#0A0A0A] border-[3px] border-[#0A0A0A] shadow-[8px_8px_0px_#D61F26] p-5 space-y-2">
            <div className="flex items-center gap-2 font-mono text-[11px] font-bold text-[#D61F26]">
              <span className="bg-[#0A0A0A] text-white px-2 py-0.5">CH. 01</span>
              <span>GALAXYHUB REST API HUB</span>
            </div>
            <p className="font-display text-2xl xl:text-3xl leading-[1.1] text-[#0A0A0A]">
              {epCount} Endpoint Aktif dalam Satu Platform GalaxyHub.
            </p>
          </div>
        </motion.div>
      </aside>

      {/* Right Authentic Manga Auth Surface */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between px-4 sm:px-8 lg:px-10 xl:px-12 py-6 sm:py-8 min-h-[100svh] lg:min-h-0">
        {/* Manga Top Header Strip */}
        <header className="flex items-center justify-between gap-3 bg-[#FFFFFF] border-[3px] border-[#0A0A0A] shadow-[4px_4px_0px_#0A0A0A] px-4 py-2.5">
          <motion.button
            type="button"
            whileHover={{ rotate: -1.5, scale: 1.03 }}
            whileTap={{ scale: 0.94 }}
            onClick={() => navigateScreen('intro')}
            className="font-display text-base sm:text-lg tracking-tight bg-[#0A0A0A] text-[#FAF8F3] px-2.5 py-0.5 border-2 border-[#0A0A0A] shadow-[2px_2px_0px_#D61F26] whitespace-nowrap shrink-0 cursor-pointer"
          >
            GALAXYHUB
          </motion.button>
          <a
            href={DEVELOPER.telegram}
            target="_blank"
            rel="noopener noreferrer"
            className="manga-tap inline-flex items-center gap-1 font-mono text-xs font-bold text-[#0A0A0A] hover:text-[#D61F26] transition-colors whitespace-nowrap shrink-0"
          >
            <span>{DEVELOPER.telegramHandle}</span>
            <BadgeCheck className="w-4 h-4 text-[#1D9BF0]" />
          </a>
        </header>

        {/* Mobile Manga Comic Cover Banner — Image untouched! */}
        {!activeGooglePending && screen === 'intro' && !artFailed && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 24 }}
            className="lg:hidden mt-5 aspect-[4/3] w-full overflow-hidden border-[3px] border-[#0A0A0A] shadow-[6px_6px_0px_#D61F26] bg-[#0A0A0A] relative"
          >
            <img
              src={ASSETS.mangaComicCoverCoder}
              alt="Ilustrasi komik Manga developer coding dengan panel dinamis"
              loading="eager"
              decoding="sync"
              onError={() => setArtFailed(true)}
              className="w-full h-full object-cover object-[50%_22%]"
            />
            <div className="absolute top-3 left-3 manga-stamp px-2.5 py-0.5 text-[10px] shadow-[3px_3px_0px_#0A0A0A] -rotate-2">
              CH. 01 · VOL. 01
            </div>
            <div className="absolute bottom-3 left-3 right-3 bg-[#FAF8F3] border-2 border-[#0A0A0A] shadow-[3px_3px_0px_#0A0A0A] px-3 py-1.5 font-mono text-[10px] font-bold text-[#0A0A0A] leading-snug text-center">
              {epCount} REST API · {catCount} Kategori · 1 Jalur Server
            </div>
          </motion.div>
        )}

        {/* Active Comic Panel View / Form */}
        <div className="flex-1 flex flex-col justify-center py-6 sm:py-8">
          <AnimatePresence mode="wait">
            {activeGooglePending ? (
              <motion.div
                key="google-otp-gate"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.18 }}
                className="manga-panel bg-[#FFFFFF] p-6 sm:p-7 space-y-5 max-w-md w-full mx-auto shadow-[8px_8px_0px_#D61F26]"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleCancelGoogleOtp}
                    className="manga-btn-paper px-3 py-1.5 inline-flex items-center gap-1.5 text-xs cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Batalkan</span>
                  </button>
                  <span className="manga-stamp px-2.5 py-0.5 text-[10px]">
                    VERIFIKASI GOOGLE
                  </span>
                </div>

                <div className="space-y-1 border-b-2 border-[#0A0A0A] pb-3">
                  <h2 className="font-display text-2xl sm:text-3xl text-[#0A0A0A]">
                    Verifikasi OTP Email
                  </h2>
                  <p className="text-xs text-[#52504A] font-medium leading-relaxed">
                    Masukkan kode 6 digit yang dikirim ke kotak masuk email{' '}
                    <span className="font-bold text-[#0A0A0A]">
                      {activeGooglePending.email}
                    </span>{' '}
                    (cek juga folder Spam) untuk menyelesaikan pendaftaran akun Google Anda.
                  </p>
                </div>

                <AutoDismissAlert
                  show={Boolean(error)}
                  messageKey={error}
                  variant="err"
                  durationMs={8000}
                  onDismiss={() => setError('')}
                >
                  {error}
                </AutoDismissAlert>
                <AutoDismissAlert
                  show={!error && Boolean(notice)}
                  messageKey={notice}
                  variant="softOk"
                  onDismiss={() => setNotice('')}
                >
                  {notice}
                </AutoDismissAlert>

                <form onSubmit={handleVerifyGoogleOtp} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="font-mono text-xs font-bold text-[#0A0A0A] block uppercase">
                      Kode OTP dari Email ({activeGooglePending.email})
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

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full manga-btn-crimson text-sm py-3 cursor-pointer disabled:opacity-60"
                  >
                    {loading ? 'Memverifikasi...' : 'Verifikasi & Daftar Akun'}
                  </button>

                  <button
                    type="button"
                    disabled={googleOtpCooldown > 0 || loading}
                    onClick={handleResendGoogleOtp}
                    className="w-full manga-btn-paper py-2.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>
                      {googleOtpCooldown > 0
                        ? `Kirim ulang dalam ${googleOtpCooldown} detik`
                        : 'Kirim ulang kode'}
                    </span>
                  </button>
                </form>
              </motion.div>
            ) : (
            <>
            {screen === 'intro' && (
              <motion.div
                key="intro"
                initial={{ opacity: 0, y: 16, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.98 }}
                transition={{ type: 'spring', stiffness: 340, damping: 26 }}
                className="manga-panel bg-[#FFFFFF] p-6 sm:p-7 space-y-6 max-w-md w-full mx-auto relative shadow-[8px_8px_0px_#0A0A0A]"
              >
                <div className="space-y-2.5">
                  <div className="inline-flex items-center gap-2">
                    <span className="manga-stamp px-2 py-0.5 text-[10px]">PROLOG</span>
                    <span className="font-mono text-[11px] font-bold text-[#52504A]">
                      EDISI 2026
                    </span>
                  </div>
                  <h1 className="font-display text-2xl sm:text-[1.85rem] text-[#0A0A0A] leading-[1.12] tracking-tight">
                    GalaxyHub Tools &amp; API Untuk Kebutuhan Data Bot WhatsApp Kamu
                  </h1>
                  <p className="text-xs sm:text-sm text-[#35332E] leading-[1.65] font-medium">
                    Akses seluruh {epCount} endpoint <span className="font-bold">REST API aktif</span> di {catCount} kategori dalam satu platform developer terpadu.
                  </p>
                </div>

                <AutoDismissAlert
                  show={Boolean(error)}
                  messageKey={error}
                  variant="err"
                  onDismiss={() => setError('')}
                >
                  {error}
                </AutoDismissAlert>
                <AutoDismissAlert
                  show={!error && Boolean(notice)}
                  messageKey={notice}
                  variant="notice"
                  onDismiss={() => setNotice('')}
                >
                  {notice}
                </AutoDismissAlert>

                <div className="space-y-3">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => navigateScreen('login')}
                    className="w-full manga-btn-ink text-sm py-3.5 px-6 inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <span>Masuk Akun</span>
                    <ArrowRight className="w-4 h-4" />
                  </motion.button>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => navigateScreen('register')}
                    className="w-full manga-btn-crimson text-sm py-3.5 px-6 inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <span>Daftar Akun Baru</span>
                  </motion.button>

                  <motion.button
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => navigateScreen('admin-login')}
                    className="w-full bg-[#FFF9E6] text-[#0A0A0A] border-[3px] border-[#0A0A0A] shadow-[4px_4px_0px_#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#FAF8F3] transition-colors font-display text-xs sm:text-sm py-3 px-5 inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#D61F26] shrink-0" />
                    <span>Login Khusus Admin / Pemilik</span>
                  </motion.button>

                  <div className="flex items-center gap-3 py-1">
                    <span className="h-[2px] flex-1 bg-[#0A0A0A]" />
                    <span className="font-mono text-[10px] font-bold text-[#0A0A0A] px-2 bg-[#ECEAE3] border border-[#0A0A0A]">
                      ATAU
                    </span>
                    <span className="h-[2px] flex-1 bg-[#0A0A0A]" />
                  </div>

                  {renderGoogleButton()}
                </div>

                {/* Manga Panel Stats Strip */}
                <div className="pt-4 border-t-[3px] border-[#0A0A0A] grid grid-cols-3 gap-2.5">
                  <motion.div
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.95 }}
                    className="bg-[#FAF8F3] border-2 border-[#0A0A0A] p-2.5 text-center shadow-[2px_2px_0px_#0A0A0A]"
                  >
                    <div className="font-mono text-xl font-bold tabular-nums text-[#0A0A0A]">
                      {epCount}
                    </div>
                    <div className="font-mono text-[10px] font-bold text-[#52504A]">ENDPOINT</div>
                  </motion.div>
                  <motion.div
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.95 }}
                    className="bg-[#FAF8F3] border-2 border-[#0A0A0A] p-2.5 text-center shadow-[2px_2px_0px_#D61F26]"
                  >
                    <div className="font-mono text-xl font-bold tabular-nums text-[#D61F26]">
                      24/7
                    </div>
                    <div className="font-mono text-[10px] font-bold text-[#52504A]">LIVE CHAT</div>
                  </motion.div>
                  <motion.div
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.95 }}
                    className="bg-[#FAF8F3] border-2 border-[#0A0A0A] p-2.5 text-center shadow-[2px_2px_0px_#0A0A0A]"
                  >
                    <div className="font-mono text-xl font-bold tabular-nums text-[#0A0A0A]">
                      {catCount}
                    </div>
                    <div className="font-mono text-[10px] font-bold text-[#52504A]">KATEGORI</div>
                  </motion.div>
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
                className="manga-panel bg-[#FFFFFF] p-6 sm:p-7 space-y-5 max-w-md w-full mx-auto shadow-[8px_8px_0px_#0A0A0A]"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleBackNavigation(false)}
                    className="manga-btn-paper px-3 py-1.5 inline-flex items-center gap-1.5 text-xs cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Kembali</span>
                  </button>
                  <span className="manga-stamp px-2.5 py-0.5 text-[10px]">MASUK</span>
                </div>

                <div className="space-y-1 border-b-2 border-[#0A0A0A] pb-3">
                  <h2 className="font-display text-2xl sm:text-3xl text-[#0A0A0A]">Masuk Akun</h2>
                  <p className="text-xs text-[#52504A] font-medium leading-relaxed">
                    Masuk cepat pakai Google atau Email &amp; Password Anda.
                  </p>
                </div>

                <AutoDismissAlert
                  show={Boolean(error)}
                  messageKey={error}
                  variant="err"
                  onDismiss={() => setError('')}
                >
                  {error}
                </AutoDismissAlert>
                <AutoDismissAlert
                  show={!error && Boolean(notice)}
                  messageKey={notice}
                  variant="notice"
                  onDismiss={() => setNotice('')}
                >
                  {notice}
                </AutoDismissAlert>

                {renderGoogleButton()}

                <div className="flex items-center gap-3">
                  <span className="h-[2px] flex-1 bg-[#0A0A0A]" />
                  <span className="font-mono text-[10px] font-bold text-[#0A0A0A] px-2 bg-[#ECEAE3] border border-[#0A0A0A]">
                    EMAIL
                  </span>
                  <span className="h-[2px] flex-1 bg-[#0A0A0A]" />
                </div>

                <form onSubmit={handlePasswordLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="login-email" className="font-mono text-xs font-bold text-[#0A0A0A] block uppercase">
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

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor="login-pw" className="font-mono text-xs font-bold text-[#0A0A0A] uppercase">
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
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#0A0A0A] hover:text-[#D61F26] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full manga-btn-ink text-sm py-3 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>{loading ? 'Memeriksa...' : 'Masuk Sekarang'}</span>
                  </button>
                </form>

                {adminClaimAvailable && (
                  <div className="pt-3 border-t-2 border-[#0A0A0A]/20 flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#52504A] font-medium">Pemilik website?</span>
                    <button
                      type="button"
                      onClick={() => navigateScreen('admin-claim')}
                      className="inline-flex items-center gap-1 font-mono font-bold text-[#D61F26] hover:underline cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Aktivasi Admin</span>
                    </button>
                  </div>
                )}

                <p className="text-xs text-[#52504A] font-medium text-center">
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

            {screen === 'admin-login' && (
              <motion.div
                key="admin-login"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.18 }}
                className="manga-panel bg-[#FFFFFF] p-6 sm:p-7 space-y-5 max-w-md w-full mx-auto shadow-[8px_8px_0px_#D61F26]"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleBackNavigation(false)}
                    className="manga-btn-paper px-3 py-1.5 inline-flex items-center gap-1.5 text-xs cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Kembali</span>
                  </button>
                  <span className="manga-stamp px-2.5 py-0.5 text-[10px] inline-flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" />
                    <span>KHUSUS OWNER</span>
                  </span>
                </div>

                <div className="space-y-1 border-b-2 border-[#0A0A0A] pb-3">
                  <h2 className="font-display text-2xl sm:text-3xl text-[#0A0A0A]">
                    Login Admin / Pemilik
                  </h2>
                  <p className="text-xs text-[#52504A] font-medium leading-relaxed">
                    Akses terbatas khusus pemilik website GalaxyHub untuk kelola user, limit, notifikasi, API Key server, dan update sistem.
                  </p>
                </div>

                <AutoDismissAlert
                  show={Boolean(error)}
                  messageKey={error}
                  variant="err"
                  onDismiss={() => setError('')}
                >
                  {error}
                </AutoDismissAlert>
                <AutoDismissAlert
                  show={!error && Boolean(notice)}
                  messageKey={notice}
                  variant="notice"
                  onDismiss={() => setNotice('')}
                >
                  {notice}
                </AutoDismissAlert>

                <form onSubmit={handlePasswordLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="admin-email" className="font-mono text-xs font-bold text-[#0A0A0A] block uppercase">
                      Email Pemilik
                    </label>
                    <input
                      id="admin-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="wahyuramadhandev@gmail.com"
                      className="manga-input w-full px-3.5 py-2.5 text-sm font-medium"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="admin-pw" className="font-mono text-xs font-bold text-[#0A0A0A] block uppercase">
                      Password Admin
                    </label>
                    <div className="relative">
                      <input
                        id="admin-pw"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Masukkan password admin"
                        className="manga-input w-full pl-3.5 pr-11 py-2.5 text-sm font-medium"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#0A0A0A] hover:text-[#D61F26] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full manga-btn-crimson text-sm py-3 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{loading ? 'Memverifikasi Admin...' : 'Masuk Panel Admin'}</span>
                  </button>
                </form>

                <div className="flex items-center gap-3">
                  <span className="h-[2px] flex-1 bg-[#0A0A0A]" />
                  <span className="font-mono text-[10px] font-bold text-[#0A0A0A] px-2 bg-[#ECEAE3] border border-[#0A0A0A]">
                    ATAU GOOGLE OWNER
                  </span>
                  <span className="h-[2px] flex-1 bg-[#0A0A0A]" />
                </div>

                {renderGoogleButton()}

                {adminClaimAvailable && (
                  <div className="pt-3 border-t-2 border-[#0A0A0A]/20 flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#52504A] font-medium">Belum set password Admin?</span>
                    <button
                      type="button"
                      onClick={() => navigateScreen('admin-claim')}
                      className="inline-flex items-center gap-1 font-mono font-bold text-[#D61F26] hover:underline cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Aktivasi Pertama Kali</span>
                    </button>
                  </div>
                )}
              </motion.div>
            )}

            {screen === 'admin-claim' && (
              <motion.div
                key="admin-claim"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.18 }}
                className="manga-panel bg-[#FFFFFF] p-6 sm:p-7 space-y-5 max-w-md w-full mx-auto shadow-[8px_8px_0px_#D61F26]"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleBackNavigation(false)}
                    className="manga-btn-paper px-3 py-1.5 inline-flex items-center gap-1.5 text-xs cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Login</span>
                  </button>
                  <span className="manga-stamp px-2.5 py-0.5 text-[10px]">OWNER SETUP</span>
                </div>

                <div className="space-y-1 border-b-2 border-[#0A0A0A] pb-3">
                  <h2 className="font-display text-2xl sm:text-3xl text-[#0A0A0A]">
                    Aktivasi Password Admin
                  </h2>
                  <p className="text-xs text-[#52504A] font-medium leading-relaxed">
                    Tetapkan password Admin sekali saja. Disimpan terenkripsi di database server.
                  </p>
                </div>

                <AutoDismissAlert
                  show={Boolean(error)}
                  messageKey={error}
                  variant="err"
                  onDismiss={() => setError('')}
                >
                  {error}
                </AutoDismissAlert>

                <form onSubmit={handleAdminClaim} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="claim-email" className="font-mono text-xs font-bold text-[#0A0A0A] block uppercase">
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

                  <div className="space-y-1.5">
                    <label htmlFor="claim-pw" className="font-mono text-xs font-bold text-[#0A0A0A] block uppercase">
                      Password Admin Baru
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
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#0A0A0A] hover:text-[#D61F26] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full manga-btn-crimson text-sm py-3 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{loading ? 'Menyimpan...' : 'Aktifkan & Masuk Admin'}</span>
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
                className="manga-panel bg-[#FFFFFF] p-6 sm:p-7 space-y-5 max-w-md w-full mx-auto shadow-[8px_8px_0px_#0A0A0A]"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleBackNavigation(false)}
                    className="manga-btn-paper px-3 py-1.5 inline-flex items-center gap-1.5 text-xs cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Kembali</span>
                  </button>
                  <span className="manga-stamp px-2.5 py-0.5 text-[10px]">
                    {screen === 'register' ? 'DAFTAR' : 'RESET'}
                  </span>
                </div>

                <div className="space-y-1 border-b-2 border-[#0A0A0A] pb-3">
                  <h2 className="font-display text-2xl sm:text-3xl text-[#0A0A0A]">
                    {screen === 'register' ? 'Daftar Akun Baru' : 'Reset Password'}
                  </h2>
                  <p className="text-xs text-[#52504A] font-medium leading-relaxed">
                    {screen === 'register'
                      ? 'Lengkapi data di bawah ini dan verifikasi kode 6 digit yang dikirim ke inbox email aktif Anda (saldo awal 0 limit).'
                      : 'Kirim kode 6 digit ke email terdaftar Anda untuk membuat password baru.'}
                  </p>
                </div>

                <AutoDismissAlert
                  show={Boolean(error)}
                  messageKey={error}
                  variant="err"
                  durationMs={accountExistsHint ? 8000 : 5500}
                  onDismiss={() => setError('')}
                >
                  <div className="space-y-2">
                    <div>{error}</div>
                    {accountExistsHint && (
                      <button
                        type="button"
                        onClick={() => navigateScreen('login')}
                        className="bg-white text-[#0A0A0A] border-2 border-[#0A0A0A] px-3 py-1 text-[11px] font-bold cursor-pointer"
                      >
                        Pindah ke Halaman Login
                      </button>
                    )}
                  </div>
                </AutoDismissAlert>

                <AutoDismissAlert
                  show={Boolean(notice)}
                  messageKey={notice}
                  variant="softOk"
                  onDismiss={() => setNotice('')}
                >
                  {notice}
                </AutoDismissAlert>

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
                      <div className="space-y-1.5">
                        <label htmlFor="otp-name" className="font-mono text-xs font-bold text-[#0A0A0A] block uppercase">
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

                    <div className="space-y-1.5">
                      <label htmlFor="otp-email" className="font-mono text-xs font-bold text-[#0A0A0A] block uppercase">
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
                      {screen === 'register' && (
                        <p className="text-[11px] text-[#52504A] leading-snug">
                          Kode OTP 6 digit akan dikirim langsung ke kotak masuk email Anda.
                        </p>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={loading || emailFormCooldown > 0}
                      className="w-full manga-btn-crimson text-sm py-3 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <Mail className="w-4 h-4" />
                      <span>
                        {loading
                          ? 'Menyiapkan kode...'
                          : emailFormCooldown > 0
                          ? `Kirim ulang (${emailFormCooldown}d)`
                          : 'Kirim Kode Verifikasi'}
                      </span>
                    </button>

                    {screen === 'register' && (
                      <>
                        <div className="flex items-center gap-3 py-1">
                          <span className="h-[2px] flex-1 bg-[#0A0A0A]" />
                          <span className="font-mono text-[10px] font-bold text-[#0A0A0A] px-2 bg-[#ECEAE3] border border-[#0A0A0A]">
                            ATAU LEWAT GOOGLE
                          </span>
                          <span className="h-[2px] flex-1 bg-[#0A0A0A]" />
                        </div>
                        {renderGoogleButton()}
                      </>
                    )}
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="font-mono text-xs font-bold text-[#0A0A0A] block uppercase">
                        Kode 6 Digit dari Email ({email})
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

                    <div className="space-y-1.5">
                      <label htmlFor="otp-pw" className="font-mono text-xs font-bold text-[#0A0A0A] block uppercase">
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
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#0A0A0A] hover:text-[#D61F26] cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full manga-btn-crimson text-sm py-3 cursor-pointer disabled:opacity-60"
                    >
                      {loading
                        ? 'Memverifikasi...'
                        : screen === 'register'
                        ? 'Verifikasi & Daftar Akun'
                        : 'Verifikasi & Simpan Password'}
                    </button>

                    <button
                      type="button"
                      disabled={emailFormCooldown > 0 || loading}
                      onClick={() => handleSendOtp(screen)}
                      className="w-full manga-btn-paper py-2.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{emailFormCooldown > 0 ? `Kirim ulang dalam ${emailFormCooldown} detik` : 'Kirim ulang kode'}</span>
                    </button>
                  </form>
                )}

                {screen === 'register' && (
                  <p className="text-xs text-[#52504A] font-medium text-center">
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
            </>
            )}
          </AnimatePresence>
        </div>

        {/* Bold Manga Footer Strip */}
        <footer className="bg-[#0A0A0A] text-[#FAF8F3] border-[3px] border-[#0A0A0A] shadow-[4px_4px_0px_#D61F26] px-4 py-2.5 flex items-center justify-between gap-3 font-mono text-[11px] font-bold">
          <span>© 2026 {DEVELOPER.name}</span>
          <span className="text-[#FF6B6B]">MANGA VOL. 01</span>
        </footer>
      </div>
    </div>
  );
}

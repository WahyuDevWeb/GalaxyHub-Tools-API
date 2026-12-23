import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  Check,
  CheckCircle2,
  Coins,
  ExternalLink,
  Eye,
  EyeOff,
  Gauge,
  KeyRound,
  Loader2,
  MessageSquare,
  Plus,
  Minus,
  Radio,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Users,
  X,
  ZoomIn,
} from 'lucide-react';
import { NEXA_DASHBOARD_URL } from '../data/toolsCatalog';
import { UpdateCheckerBar } from './UpdateCheckerBar';
import { AutoDismissAlert } from './AutoDismissAlert';

interface AdminStats {
  totalUsers: number;
  onlineUsers: number;
  regularUsers?: number;
  adminCount?: number;
  activeTabUsers?: number;
  adminOnline24h?: boolean;
  aiAutoReplyEnabled?: boolean;
  upstreamLimitTotal?: number;
  upstreamLimitUsed?: number;
  upstreamLimitRemaining?: number;
  upstreamLimitSyncedAt?: string | null;
  nexaCookieConfigured?: boolean;
  nexaLoginConfigured?: boolean;
  nexaAuthSource?: string;
  databaseConnected?: boolean;
  totalUserLimitsDistributed?: number;
  totalUserLimitsUsed?: number;
  unreadAdminChats: number;
  unreadAdminNotifs: number;
  pendingTopUps?: number;
}

interface AdminUserRow {
  id: string;
  email: string;
  name: string;
  provider: 'email-otp' | 'google';
  isAdmin: boolean;
  passwordStatus: 'protected' | 'google' | 'unset';
  limitBalance: number;
  totalLimitUsed: number;
  limitVersion?: number;
  totalRequests: number;
  channelJoined: boolean;
  online: boolean;
  createdAt: string;
}

interface AdminTopUpOrder {
  id: string;
  email: string;
  name: string;
  packageId: 'plus' | 'pro' | 'max';
  packageName: string;
  limitAmount: number;
  priceIdr: number;
  paymentMethod: 'seabank' | 'qris';
  senderName: string;
  note: string;
  proofImage?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  processedAt?: string;
}

interface AdminNotificationRow {
  id: string;
  recipient: string;
  title: string;
  body: string;
  type: 'system' | 'topup' | 'chat' | 'purchase_request';
  createdAt: string;
}

interface NexaConfigState {
  configured: boolean;
  maskedKey: string;
  keyLength?: number;
  source: 'database' | 'env' | 'none';
  dashboardUrl: string;
  lastSyncAt: string | null;
  totalEndpoints: number;
  totalNeedKey: number;
  persistedToDb?: boolean;
}

interface AdminDashboardViewProps {
  authHeader: string;
  onOpenChatWithUser: (email: string) => void;
  onCatalogUpdated?: () => void;
  onRefreshAll?: () => Promise<void> | void;
  onLiveStatusChanged?: (status: { adminOnline24h: boolean; aiAutoReplyEnabled: boolean }) => void;
  onAdminLimitChanged?: (limit: { total: number; used: number; remaining: number }) => void;
  onGlobalKeyStatusChanged?: (ready: boolean) => void;
  onNotificationsChanged?: () => void;
  onPresenceChanged?: (presence: {
    onlineCount: number;
    userCount?: number;
    adminCount?: number;
    totalRegistered: number;
    updatedAt?: number;
  }) => void;
}

export function AdminDashboardView({
  authHeader,
  onOpenChatWithUser,
  onCatalogUpdated,
  onRefreshAll,
  onLiveStatusChanged,
  onAdminLimitChanged,
  onGlobalKeyStatusChanged,
  onNotificationsChanged,
  onPresenceChanged,
}: AdminDashboardViewProps) {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [topupOrders, setTopupOrders] = useState<AdminTopUpOrder[]>([]);
  const [recentNotifications, setRecentNotifications] = useState<AdminNotificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshEpoch, setRefreshEpoch] = useState(0);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [topRefreshToast, setTopRefreshToast] = useState<{ key: string; type: 'ok' | 'err'; text: string } | null>(null);
  const [userSearch, setUserSearch] = useState('');

  // Live Status toggles
  const [togglingStatus, setTogglingStatus] = useState(false);

  // One-Path NexaDev API Key Config
  const [nexaConfig, setNexaConfig] = useState<NexaConfigState | null>(null);
  const [nexaKeyInput, setNexaKeyInput] = useState('');
  const [verifyingKey, setVerifyingKey] = useState(false);
  const [keyCheckState, setKeyCheckState] = useState<'idle' | 'valid' | 'invalid'>('idle');
  const [keyCheckMsg, setKeyCheckMsg] = useState('');
  const [shakeKeyCard, setShakeKeyCard] = useState(false);

  // TopUp Order processing & Proof Lightbox
  const [processingOrderId, setProcessingOrderId] = useState<string | null>(null);
  const [proofLightbox, setProofLightbox] = useState<string | null>(null);

  // Real-time Upstream Limit Tracker (api.nexadev.my.id/home)
  const [nexaUsernameInput, setNexaUsernameInput] = useState('');
  const [nexaPasswordInput, setNexaPasswordInput] = useState('');
  const [showNexaPassword, setShowNexaPassword] = useState(false);
  const [savingNexaLogin, setSavingNexaLogin] = useState(false);
  const [clearingNexaAuth, setClearingNexaAuth] = useState(false);
  const [nexaCookieInput, setNexaCookieInput] = useState('');
  const [showCookie, setShowCookie] = useState(false);
  const [limitTrackerMsg, setLimitTrackerMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Notification Modal
  const [notifTarget, setNotifTarget] = useState<string>('all');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [sendingNotif, setSendingNotif] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  // Global Notification Delete
  const [deletingNotifId, setDeletingNotifId] = useState<string | null>(null);
  const [clearingAllNotifs, setClearingAllNotifs] = useState(false);

  // Limit Editor Modal
  const [limitTarget, setLimitTarget] = useState<AdminUserRow | null>(null);
  const [limitAction, setLimitAction] = useState<'add' | 'subtract' | 'set' | 'reset'>('add');
  const [limitAmount, setLimitAmount] = useState('3000');
  const [savingLimit, setSavingLimit] = useState(false);

  // Delete Confirm Modal
  const [deleteTargetEmail, setDeleteTargetEmail] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Keep parent callbacks in refs so inline arrows in App.tsx never re-trigger loadOverview/useEffect loops
  const onLiveStatusChangedRef = useRef(onLiveStatusChanged);
  onLiveStatusChangedRef.current = onLiveStatusChanged;
  const onAdminLimitChangedRef = useRef(onAdminLimitChanged);
  onAdminLimitChangedRef.current = onAdminLimitChanged;
  const onGlobalKeyStatusChangedRef = useRef(onGlobalKeyStatusChanged);
  onGlobalKeyStatusChangedRef.current = onGlobalKeyStatusChanged;
  const onPresenceChangedRef = useRef(onPresenceChanged);
  onPresenceChangedRef.current = onPresenceChanged;
  const hasLoadedOverviewRef = useRef(false);
  const overviewInFlightRef = useRef(false);
  const overviewSeqRef = useRef(0);

  const buildHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { 'X-Requested-With': 'GalaxyHub' };
    if (authHeader) h.Authorization = authHeader;
    return h;
  }, [authHeader]);

  const loadNexaConfig = useCallback(async () => {
    try {
      const resp = await fetch('/api/admin/nexa-config', {
        cache: 'no-store',
        credentials: 'same-origin',
        headers: buildHeaders(),
      });
      if (!resp.ok) return;
      const data = await resp.json();
      if (data?.ok) {
        setNexaConfig(data as NexaConfigState);
        onGlobalKeyStatusChangedRef.current?.(Boolean(data.configured));
      }
    } catch {
      // Ignore transient error
    }
  }, [buildHeaders]);

  const loadOverview = useCallback(
    async (silent = false, force = false): Promise<boolean> => {
      if (overviewInFlightRef.current && !force) return true;
      overviewInFlightRef.current = true;
      const reqSeq = ++overviewSeqRef.current;
      if (!silent && !hasLoadedOverviewRef.current) setLoading(true);
      try {
        const resp = await fetch('/api/admin/overview', {
          cache: 'no-store',
          credentials: 'same-origin',
          headers: buildHeaders(),
        });
        const data = await resp.json().catch(() => ({}));
        if (reqSeq !== overviewSeqRef.current) return true;
        if (!resp.ok) {
          setError(data.error || 'Gagal memuat dashboard Admin.');
          return false;
        }
        hasLoadedOverviewRef.current = true;
        setError('');
        const nextStats = data.stats as AdminStats;
        setStats(nextStats);
        setUsers((data.users || []) as AdminUserRow[]);
        setTopupOrders((data.topupOrders || []) as AdminTopUpOrder[]);
        setRecentNotifications((data.recentNotifications || []) as AdminNotificationRow[]);
        if (typeof nextStats?.onlineUsers === 'number') {
          onPresenceChangedRef.current?.({
            onlineCount: nextStats.onlineUsers,
            userCount: nextStats.regularUsers,
            adminCount: nextStats.adminCount,
            totalRegistered: nextStats.totalUsers,
            updatedAt: Date.now(),
          });
        }
        if (typeof nextStats?.adminOnline24h === 'boolean') {
          onLiveStatusChangedRef.current?.({
            adminOnline24h: nextStats.adminOnline24h,
            aiAutoReplyEnabled: !nextStats.adminOnline24h,
          });
        }
        if (
          typeof nextStats?.upstreamLimitTotal === 'number' &&
          typeof nextStats?.upstreamLimitUsed === 'number'
        ) {
          const remaining =
            typeof nextStats.upstreamLimitRemaining === 'number'
              ? Math.max(0, nextStats.upstreamLimitRemaining)
              : Math.max(0, nextStats.upstreamLimitTotal - nextStats.upstreamLimitUsed);
          onAdminLimitChangedRef.current?.({
            total: nextStats.upstreamLimitTotal,
            used: nextStats.upstreamLimitUsed,
            remaining,
          });
        }
        return true;
      } catch {
        if (reqSeq === overviewSeqRef.current) {
          setError('Gagal terhubung ke server Admin.');
        }
        return false;
      } finally {
        if (reqSeq === overviewSeqRef.current) {
          overviewInFlightRef.current = false;
          if (!silent) setLoading(false);
        }
      }
    },
    [buildHeaders]
  );

  useEffect(() => {
    if (!topRefreshToast) return;
    const t = window.setTimeout(() => setTopRefreshToast(null), 4200);
    return () => window.clearTimeout(t);
  }, [topRefreshToast]);

  const handleRefreshPanel = async () => {
    if (refreshing) return;
    setRefreshing(true);
    setBanner(null);
    try {
      const [overviewOk] = await Promise.all([
        loadOverview(true, true),
        loadNexaConfig(),
        Promise.resolve(onCatalogUpdated?.()),
        Promise.resolve(onNotificationsChanged?.()),
        Promise.resolve(onRefreshAll?.()),
        new Promise((resolve) => window.setTimeout(resolve, 420)),
      ]);
      setRefreshEpoch((e) => e + 1);
      const msg = overviewOk
        ? 'Panel Admin berhasil disegarkan · Seluruh data terbaru telah dimuat ulang.'
        : 'Gagal menyegarkan data Panel Admin. Periksa koneksi server Anda.';
      const type = overviewOk ? 'ok' : 'err';
      setBanner({ type, text: msg });
      setTopRefreshToast({ key: `${Date.now()}:${type}`, type, text: msg });
    } catch {
      const msg = 'Gagal menyegarkan data Panel Admin.';
      setBanner({ type: 'err', text: msg });
      setTopRefreshToast({ key: `${Date.now()}:err`, type: 'err', text: msg });
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadOverview(false);
    loadNexaConfig();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadOverview(true);
      }
    }, 25_000);
    return () => window.clearInterval(timer);
  }, [loadOverview, loadNexaConfig]);

  const handleToggleAdminOnline = async (nextAdminOnline: boolean) => {
    setTogglingStatus(true);
    setBanner(null);
    try {
      const resp = await fetch('/api/admin/live-status', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          ...buildHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          adminOnline24h: nextAdminOnline,
          aiAutoReplyEnabled: !nextAdminOnline,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        setBanner({ type: 'err', text: data.error || 'Gagal mengubah status live Admin.' });
        return;
      }
      const nextOnline = Boolean(data.adminOnline24h);
      const nextAi = !nextOnline;
      setStats((prev) =>
        prev
          ? {
              ...prev,
              adminOnline24h: nextOnline,
              aiAutoReplyEnabled: nextAi,
            }
          : prev
      );
      onLiveStatusChanged?.({
        adminOnline24h: nextOnline,
        aiAutoReplyEnabled: nextAi,
      });
      setBanner({
        type: 'ok',
        text: `Status diperbarui: Admin ${nextOnline ? 'ON (AI Auto-Reply otomatis OFF)' : 'OFF (AI Auto-Reply otomatis ON)'}.`,
      });
    } catch {
      setBanner({ type: 'err', text: 'Koneksi gagal saat mengubah status live.' });
    } finally {
      setTogglingStatus(false);
    }
  };

  const triggerKeyShake = () => {
    setShakeKeyCard(false);
    window.requestAnimationFrame(() => {
      setShakeKeyCard(true);
      window.setTimeout(() => setShakeKeyCard(false), 500);
    });
  };

  const handleVerifyCurrentKey = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const candidate = nexaKeyInput.trim();
    if (!candidate && !nexaConfig?.configured) {
      setKeyCheckState('invalid');
      setKeyCheckMsg('Tempel API Key dari api.nexadev.my.id/home terlebih dahulu lalu klik Cek Key.');
      triggerKeyShake();
      return;
    }
    setVerifyingKey(true);
    setKeyCheckMsg('');
    setBanner(null);
    try {
      const resp = await fetch('/api/admin/nexa-config/verify', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          ...buildHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(candidate ? { apiKey: candidate } : {}),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        setKeyCheckState('invalid');
        setKeyCheckMsg(data.error || 'API Key terdeteksi SALAH atau tidak aktif.');
        triggerKeyShake();
        return;
      }
      setKeyCheckState('valid');
      const okMsg = `${data.message || 'API Key VALID & terhubung!'}${
        typeof data.latencyMs === 'number' && !String(data.message || '').includes('ms)')
          ? ` (${data.latencyMs}ms)`
          : ''
      }`;
      setKeyCheckMsg(okMsg);
      onGlobalKeyStatusChangedRef.current?.(true);
      if (data.saved) {
        setNexaKeyInput('');
        setBanner({ type: 'ok', text: okMsg });
      }
      await loadNexaConfig();
      onCatalogUpdated?.();
    } catch {
      setKeyCheckState('invalid');
      setKeyCheckMsg('Gagal terhubung ke server untuk memeriksa API Key.');
      triggerKeyShake();
    } finally {
      setVerifyingKey(false);
    }
  };

  const handleLoginAndSync = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = nexaUsernameInput.trim();
    const cleanCookie = nexaCookieInput.trim();
    const hasPartialLogin = Boolean(cleanUser) !== Boolean(nexaPasswordInput);
    if (hasPartialLogin) {
      setLimitTrackerMsg({
        type: 'err',
        text: 'Isi Username dan Password keduanya untuk Auto-Login, atau kosongkan keduanya untuk sinkron sesi yang sudah tersimpan.',
      });
      return;
    }

    setSavingNexaLogin(true);
    setLimitTrackerMsg(null);
    try {
      let resp: Response;
      if (cleanUser && nexaPasswordInput) {
        resp = await fetch('/api/admin/nexa-limit', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            ...buildHeaders(),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            nexaUsername: cleanUser,
            nexaPassword: nexaPasswordInput,
          }),
        });
      } else if (cleanCookie) {
        resp = await fetch('/api/admin/nexa-limit', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            ...buildHeaders(),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ sessionCookie: cleanCookie }),
        });
      } else {
        resp = await fetch('/api/admin/nexa-limit/sync', {
          method: 'POST',
          credentials: 'same-origin',
          headers: buildHeaders(),
        });
      }

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        setLimitTrackerMsg({
          type: 'err',
          text:
            data.error ||
            'Login & Sinkron gagal. Periksa Username/Password atau Cookie PHPSESSID Anda.',
        });
        return;
      }

      setNexaUsernameInput('');
      setNexaPasswordInput('');
      setNexaCookieInput('');
      const nextTotal = Number(data.total ?? 0);
      const nextUsed = Number(data.used ?? 0);
      const nextRemaining = Number(data.remaining ?? Math.max(0, nextTotal - nextUsed));
      setStats((prev) =>
        prev
          ? {
              ...prev,
              upstreamLimitTotal: nextTotal,
              upstreamLimitUsed: nextUsed,
              upstreamLimitRemaining: nextRemaining,
              upstreamLimitSyncedAt: data.syncedAt || new Date().toISOString(),
              nexaLoginConfigured:
                typeof data.loginConfigured === 'boolean' ? data.loginConfigured : prev.nexaLoginConfigured,
              nexaCookieConfigured:
                typeof data.cookieConfigured === 'boolean' ? data.cookieConfigured : prev.nexaCookieConfigured,
            }
          : prev
      );
      setLimitTrackerMsg({
        type: 'ok',
        text:
          data.message ||
          `Login & Sinkron berhasil! Sisa ${nextRemaining.toLocaleString('id-ID')} / ${nextTotal.toLocaleString('id-ID')}.`,
      });
      onAdminLimitChanged?.({
        total: nextTotal,
        used: nextUsed,
        remaining: nextRemaining,
      });
      await loadOverview(true);
    } catch {
      setLimitTrackerMsg({ type: 'err', text: 'Gagal terhubung ke server saat proses Login & Sinkron.' });
    } finally {
      setSavingNexaLogin(false);
    }
  };

  const handleClearNexaAuth = async () => {
    setClearingNexaAuth(true);
    setLimitTrackerMsg(null);
    try {
      const resp = await fetch('/api/admin/nexa-limit', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          ...buildHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ clearAuth: true }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        setLimitTrackerMsg({ type: 'err', text: data.error || 'Gagal memutuskan sesi.' });
        return;
      }
      setNexaUsernameInput('');
      setNexaPasswordInput('');
      setNexaCookieInput('');
      setLimitTrackerMsg({
        type: 'ok',
        text: data.message || 'Sesi Auto-Login & cache PHPSESSID berhasil dihapus.',
      });
      await loadOverview(true);
    } catch {
      setLimitTrackerMsg({ type: 'err', text: 'Gagal terhubung ke server.' });
    } finally {
      setClearingNexaAuth(false);
    }
  };

  const handleProcessTopUp = async (order: AdminTopUpOrder, decision: 'approve' | 'reject') => {
    setProcessingOrderId(order.id);
    setBanner(null);
    try {
      const resp = await fetch(`/api/admin/topup/${encodeURIComponent(order.id)}/${decision}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          ...buildHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(
          decision === 'reject'
            ? { reason: 'Transfer belum terverifikasi. Silakan kirim ulang bukti transfer via Live Chat.' }
            : {}
        ),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setBanner({ type: 'err', text: data.error || 'Gagal memproses pesanan TopUp.' });
        return;
      }
      if (decision === 'approve') {
        const nextStatus: AdminTopUpOrder['status'] = 'approved';
        setTopupOrders((prev) =>
          prev.map((item) => (item.id === order.id ? { ...item, status: nextStatus } : item))
        );
        if (typeof data.newBalance === 'number') {
          setUsers((prev) =>
            prev.map((u) =>
              u.email.toLowerCase() === order.email.toLowerCase()
                ? { ...u, limitBalance: Math.max(0, Number(data.newBalance)) }
                : u
            )
          );
        }
      } else {
        setTopupOrders((prev) =>
          prev.map((item) => (item.id === order.id ? { ...item, status: 'rejected' } : item))
        );
      }
      setBanner({
        type: 'ok',
        text:
          decision === 'approve'
            ? `TopUp ${order.packageName} untuk ${order.email} disetujui (+${order.limitAmount.toLocaleString('id-ID')} Limit).`
            : `Pesanan TopUp ${order.id} ditolak.`,
      });
      await loadOverview(true, true);
      onNotificationsChanged?.();
    } catch {
      setBanner({ type: 'err', text: 'Koneksi gagal saat memproses TopUp.' });
    } finally {
      setProcessingOrderId(null);
    }
  };

  const handleUpdateUserLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!limitTarget) return;
    setSavingLimit(true);
    setBanner(null);
    const parsed = limitAction === 'reset' ? 0 : Math.max(0, Math.floor(Number(limitAmount) || 0));
    try {
      const resp = await fetch('/api/admin/users/limit', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          ...buildHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: limitTarget.email,
          action: limitAction,
          amount: parsed,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setBanner({ type: 'err', text: data.error || 'Gagal mengubah limit user.' });
        return;
      }
      const nextBalance = Math.max(0, Number(data.limitBalance ?? 0));
      const nextVersion = typeof data.limitVersion === 'number' ? data.limitVersion : undefined;
      setUsers((prev) =>
        prev.map((u) =>
          u.email.toLowerCase() === limitTarget.email.toLowerCase()
            ? {
                ...u,
                limitBalance: nextBalance,
                ...(nextVersion !== undefined ? { limitVersion: nextVersion } : {}),
              }
            : u
        )
      );
      setBanner({
        type: 'ok',
        text: `Limit ${limitTarget.email} diperbarui menjadi ${nextBalance.toLocaleString('id-ID')}.`,
      });
      setLimitTarget(null);
      await loadOverview(true, true);
      onNotificationsChanged?.();
    } catch {
      setBanner({ type: 'err', text: 'Koneksi gagal saat memperbarui limit.' });
    } finally {
      setSavingLimit(false);
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTitle.trim() || !notifBody.trim()) return;
    setSendingNotif(true);
    setBanner(null);
    try {
      const resp = await fetch('/api/admin/users/notify', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          ...buildHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: notifTarget,
          title: notifTitle.trim(),
          body: notifBody.trim(),
          type: 'system',
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setBanner({ type: 'err', text: data.error || 'Gagal mengirim notifikasi.' });
        return;
      }
      setBanner({
        type: 'ok',
        text: `Notifikasi berhasil dikirim ke ${data.sent ?? 1} user.`,
      });
      setNotifOpen(false);
      setNotifTitle('');
      setNotifBody('');
      await loadOverview(true);
      onNotificationsChanged?.();
    } catch {
      setBanner({ type: 'err', text: 'Koneksi gagal saat mengirim notifikasi.' });
    } finally {
      setSendingNotif(false);
    }
  };

  const handleDeleteNotificationGlobal = async (id: string) => {
    setDeletingNotifId(id);
    setBanner(null);
    try {
      const resp = await fetch(`/api/admin/notifications/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: buildHeaders(),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setBanner({ type: 'err', text: data.error || 'Gagal menghapus notifikasi.' });
        return;
      }
      setBanner({
        type: 'ok',
        text: `Notifikasi dihapus bersih (${data.deletedCount ?? 1} salinan di semua user & Admin).`,
      });
      await loadOverview(true);
      onNotificationsChanged?.();
    } catch {
      setBanner({ type: 'err', text: 'Koneksi gagal saat menghapus notifikasi.' });
    } finally {
      setDeletingNotifId(null);
    }
  };

  const handleClearAllNotificationsGlobal = async () => {
    setClearingAllNotifs(true);
    setBanner(null);
    try {
      const resp = await fetch('/api/admin/notifications', {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: buildHeaders(),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setBanner({ type: 'err', text: data.error || 'Gagal membersihkan semua notifikasi.' });
        return;
      }
      setBanner({
        type: 'ok',
        text: `Seluruh notifikasi dibersihkan dari semua akun (${data.deletedCount ?? 0} dihapus).`,
      });
      await loadOverview(true);
      onNotificationsChanged?.();
    } catch {
      setBanner({ type: 'err', text: 'Koneksi gagal saat membersihkan notifikasi.' });
    } finally {
      setClearingAllNotifs(false);
    }
  };

  const handleDeleteUser = async (email: string) => {
    setDeleting(true);
    setBanner(null);
    try {
      const resp = await fetch(`/api/admin/users/${encodeURIComponent(email)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: buildHeaders(),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setBanner({ type: 'err', text: data.error || 'Gagal menghapus akun user.' });
        return;
      }
      if (data?.presence) {
        onPresenceChangedRef.current?.(data.presence);
      }
      setBanner({ type: 'ok', text: `Akun ${email} berhasil dihapus permanen.` });
      setDeleteTargetEmail(null);
      await loadOverview(true, true);
    } catch {
      setBanner({ type: 'err', text: 'Koneksi gagal saat menghapus user.' });
    } finally {
      setDeleting(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.provider.toLowerCase().includes(q)
    );
  });

  const pendingOrdersCount = topupOrders.filter((o) => o.status === 'pending').length;

  if (loading && !stats) {
    return (
      <div className="manga-panel p-12 text-center font-mono text-sm font-bold text-[#0A0A0A] flex items-center justify-center gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-[#D61F26]" />
        <span>Memuat Panel Admin...</span>
      </div>
    );
  }

  if (error && !stats) {
    return (
      <div className="manga-panel p-8 bg-[#D61F26] text-white space-y-3">
        <div className="font-display text-lg">Akses Admin Gagal Dimuat</div>
        <p className="text-sm">{error}</p>
        <button
          type="button"
          onClick={() => loadOverview(false)}
          className="bg-white text-[#0A0A0A] border-2 border-[#0A0A0A] px-4 py-2 text-xs font-bold cursor-pointer"
        >
          Coba Lagi
        </button>
      </div>
    );
  }

  const adminOnline = Boolean(stats?.adminOnline24h ?? true);
  const aiAutoReply = !adminOnline;

  return (
    <div className="space-y-8 relative">
      {/* Animated Floating Top Toast on Manual Segarkan */}
      <AnimatePresence>
        {topRefreshToast && (
          <motion.div
            key={topRefreshToast.key}
            initial={{ opacity: 0, y: -32, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -26, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 460, damping: 30, mass: 0.7 }}
            role="status"
            aria-live="polite"
            className="fixed top-3 inset-x-3 sm:left-1/2 sm:-translate-x-1/2 sm:inset-x-auto sm:w-full sm:max-w-lg z-[90] pointer-events-auto will-change-transform"
          >
            <div
              className={`border-[3px] border-[#0A0A0A] shadow-[6px_6px_0px_#0A0A0A] px-4 py-3 flex items-center justify-between gap-3 ${
                topRefreshToast.type === 'ok'
                  ? 'bg-[#0F7B53] text-white'
                  : 'bg-[#D61F26] text-white'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#FFD166]" />
                <span className="text-xs font-bold leading-snug">{topRefreshToast.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setTopRefreshToast(null)}
                aria-label="Tutup notifikasi"
                className="p-1 text-white/85 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-[3px] border-[#0A0A0A] pb-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 manga-stamp px-2.5 py-0.5 text-[10px]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>PANEL PEMILIK · AKSES TANPA BATAS</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl text-[#0A0A0A]">
            Manajemen User, Limit, TopUp &amp; Update
          </h1>
          <p className="text-sm text-[#52504A] font-medium max-w-2xl">
            Atur status Admin Online &amp; AI Auto-Reply dalam 1 tombol, setujui TopUp SeaBank, kelola limit user, kirim/hapus notifikasi global, atur 1 API Key NexaDev (/home), dan cek update dari api.nexadev.my.id.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setNotifTarget('all');
              setNotifOpen(true);
            }}
            className="manga-btn-ink px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Broadcast Notif</span>
          </button>
          <button
            type="button"
            disabled={refreshing}
            onClick={handleRefreshPanel}
            className="manga-btn-paper px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-70"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#D61F26]' : ''}`} />
            <span>{refreshing ? 'Menyegarkan...' : 'Segarkan'}</span>
          </button>
        </div>
      </div>

      <AutoDismissAlert
        show={Boolean(banner)}
        messageKey={banner?.text}
        variant={banner?.type === 'ok' ? 'ok' : 'err'}
        prominent
        onDismiss={() => setBanner(null)}
      >
        {banner?.text}
      </AutoDismissAlert>

      {/* Refreshable Admin Body Container (Visibly reloads smoothly when Segarkan is clicked) */}
      <motion.div
        key={`admin-body-${refreshEpoch}`}
        initial={refreshEpoch > 0 ? { opacity: 0.35, y: 10 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
        className="space-y-8"
      >
      {/* Unified Admin Online + AI Auto-Reply Single Toggle Panel */}
      <section>
        <div className="manga-panel p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FFFFFF]">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-[#52504A]">
              <Radio className={`w-3.5 h-3.5 ${adminOnline ? 'text-[#0F7B53]' : 'text-[#D61F26]'}`} />
              <span>STATUS ADMIN ONLINE &amp; AI AUTO-REPLY (1 KONTROL)</span>
            </div>
            <div className="font-display text-xl sm:text-2xl text-[#0A0A0A]">
              {adminOnline
                ? 'ADMIN ONLINE 24 JAM · AI AUTO-REPLY OFF'
                : 'ADMIN SEDANG OFF · AI AUTO-REPLY ON'}
            </div>
            <p className="text-xs text-[#52504A] font-medium max-w-2xl leading-relaxed">
              {adminOnline
                ? 'Admin aktif di Live Chat semua user dan AI Auto-Reply otomatis nonaktif. Klik tombol ke OFF jika Admin sedang istirahat agar AI otomatis membalas chat user.'
                : 'Admin sedang offline — AI Auto-Reply otomatis aktif membalas pertanyaan seputar GalaxyHub (dan mengarahkan ke Telegram @WahyuDevWeb). Klik ke ON saat Admin kembali online.'}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span
                className={`px-2 py-0.5 border-2 border-[#0A0A0A] font-mono text-[10px] font-bold ${
                  adminOnline ? 'bg-[#0F7B53] text-white' : 'bg-[#D61F26] text-white'
                }`}
              >
                ADMIN: {adminOnline ? 'ON' : 'OFF'}
              </span>
              <span
                className={`px-2 py-0.5 border-2 border-[#0A0A0A] font-mono text-[10px] font-bold ${
                  aiAutoReply ? 'bg-[#1D9BF0] text-white' : 'bg-[#ECEAE3] text-[#52504A]'
                }`}
              >
                AI AUTO-REPLY: {aiAutoReply ? 'ON' : 'OFF'}
              </span>
            </div>
          </div>

          <motion.button
            type="button"
            disabled={togglingStatus}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.94 }}
            onClick={() => handleToggleAdminOnline(!adminOnline)}
            className={`px-6 py-3.5 text-xs sm:text-sm font-mono font-bold border-[3px] border-[#0A0A0A] shadow-[3px_3px_0px_#0A0A0A] cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0 transition-colors ${
              adminOnline ? 'bg-[#0F7B53] text-white' : 'bg-[#D61F26] text-white'
            }`}
          >
            {adminOnline ? 'ADMIN ON' : 'ADMIN OFF'}
          </motion.button>
        </div>
      </section>

      {/* Real-time API Update Checker (ADMIN ONLY) */}
      <UpdateCheckerBar
        authHeader={authHeader}
        isAdmin={true}
        lastSyncAt={nexaConfig?.lastSyncAt}
        onUpdated={() => {
          loadNexaConfig();
          onCatalogUpdated?.();
        }}
      />

      {/* One-Path NexaDev API Key Configuration Card */}
      <section className={`manga-panel-ink p-5 sm:p-6 space-y-4 ${shakeKeyCard ? 'manga-shake' : ''}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold text-[#FF6B6B]">
              <KeyRound className="w-4 h-4" />
              <span>KONEKSI 1 JALUR · 1 API KEY UNTUK SEMUA USER</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl text-[#FAF8F3]">
              Hubungkan api.nexadev.my.id/home
            </h2>
            <p className="text-xs text-[#DCDAD2] leading-relaxed max-w-2xl">
              Cukup 1 API Key milik Admin untuk seluruh{' '}
              <strong className="text-white">{nexaConfig?.totalNeedKey ?? 20} endpoint ber-key</strong>. Saat disimpan, sistem otomatis mengecek keaslian kunci—jika salah langsung ditolak, jika benar langsung terhubung otomatis.
            </p>
          </div>
          <a
            href={`${NEXA_DASHBOARD_URL}/dashboard.php`}
            target="_blank"
            rel="noopener noreferrer"
            className="manga-btn-paper px-4 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            <span>Buka Dashboard Key</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
          <span
            className={`px-2.5 py-1 border-2 border-[#0A0A0A] font-bold ${
              verifyingKey
                ? 'bg-[#FFD166] text-[#0A0A0A]'
                : keyCheckState === 'invalid'
                ? 'bg-[#D61F26] text-white'
                : nexaConfig?.configured
                ? 'bg-[#0F7B53] text-white'
                : 'bg-[#D61F26] text-white'
            }`}
          >
            {verifyingKey
              ? 'STATUS: MEMERIKSA KEY...'
              : keyCheckState === 'invalid'
              ? 'STATUS: API KEY SALAH'
              : keyCheckState === 'valid'
              ? 'STATUS: TERHUBUNG (VALID)'
              : nexaConfig?.configured
              ? 'STATUS: TERHUBUNG'
              : 'STATUS: BELUM DIHUBUNGKAN'}
          </span>
          {nexaConfig?.maskedKey && (
            <span className="px-2.5 py-1 bg-white/10 border border-white/25 text-[#FAF8F3] break-all">
              Key: {nexaConfig.maskedKey}
            </span>
          )}
          <span className="text-[#DCDAD2]">
            Sumber:{' '}
            {nexaConfig?.source === 'database'
              ? 'api.nexadev.my.id/home (Tersimpan)'
              : nexaConfig?.source === 'env'
              ? 'api.nexadev.my.id/home (Default)'
              : 'Belum diatur'}
          </span>
        </div>

        {nexaConfig && nexaConfig.persistedToDb === false && (
          <div className="bg-[#FFD166] text-[#0A0A0A] border-2 border-[#0A0A0A] px-3.5 py-2.5 text-xs font-bold leading-relaxed">
            Database Cloudflare D1 (<code>CLOUDFLARE_*</code>) belum terhubung di environment server ini. Tanpa Cloudflare D1, API Key dan perubahan limit user tidak bisa tersimpan permanen saat refresh/redeploy di Vercel.
          </div>
        )}

        <AutoDismissAlert
          show={Boolean(keyCheckMsg)}
          messageKey={keyCheckMsg}
          variant={keyCheckState === 'valid' ? 'ok' : 'err'}
          darkSurface
          icon={
            keyCheckState === 'valid' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <ShieldCheck className="w-4 h-4 shrink-0" />
            )
          }
          onDismiss={() => setKeyCheckMsg('')}
        >
          {keyCheckMsg}
        </AutoDismissAlert>

        <form onSubmit={handleVerifyCurrentKey} className="space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              name="nexa_api_key_custom"
              autoComplete="off"
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              value={nexaKeyInput}
              onChange={(e) => {
                setNexaKeyInput(e.target.value);
                if (keyCheckState === 'invalid') setKeyCheckState('idle');
              }}
              placeholder="Tempel API Key baru dari api.nexadev.my.id/home..."
              className="flex-1 px-3.5 py-2.5 bg-[#1A1A1A] text-white border-2 border-white/40 focus:border-[#FF6B6B] focus:outline-none font-mono text-xs"
            />
            <button
              type="submit"
              disabled={verifyingKey || (!nexaKeyInput.trim() && !nexaConfig?.configured)}
              className="manga-btn-crimson px-5 py-2.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${verifyingKey ? 'animate-spin' : ''}`} />
              <span>{verifyingKey ? 'Mengecek...' : 'Cek Key'}</span>
            </button>
          </div>
          <p className="font-mono text-[10px] text-[#DCDAD2]/85">
            * Tempel API Key dari <strong>api.nexadev.my.id/home</strong> lalu klik <strong>Cek Key</strong> — jika key aktif, otomatis langsung tersimpan &amp; menggantikan key sebelumnya.
          </p>
        </form>
      </section>

      {/* Real-Time Limit Sync Card from api.nexadev.my.id/home (ADMIN ONLY) */}
      <section className="manga-panel bg-[#FFFFFF] p-5 sm:p-6 space-y-4">
        <div className="border-b-2 border-[#0A0A0A] pb-3 space-y-1">
          <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-[#D61F26] uppercase">
            <Gauge className="w-3.5 h-3.5" />
            <span>Limit Real-Time · api.nexadev.my.id/home</span>
          </div>
          <h2 className="font-display text-xl text-[#0A0A0A]">
            Sinkron &amp; Pantau Kuota API Key Admin
          </h2>
          <p className="text-xs text-[#52504A] font-medium max-w-2xl">
            Tampilan Admin tidak memakai label Unlimited. Setiap request endpoint ber-key yang berhasil otomatis mengurangi <strong>1 Limit</strong> secara real-time, atau gunakan form <strong>Login &amp; Sinkron</strong> di bawah (bisa juga disesuaikan manual lalu klik <strong>Simpan</strong>).
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-[#0A0A0A] text-[#FAF8F3] border-2 border-[#0A0A0A] shadow-[3px_3px_0px_#D61F26] p-3.5">
            <div className="font-mono text-[10px] text-[#FF6B6B] font-bold">SISA LIMIT SERVER</div>
            <div className="font-mono text-2xl font-bold tabular-nums text-white mt-0.5">
              {Number(stats?.upstreamLimitRemaining ?? 0).toLocaleString('id-ID')}
            </div>
          </div>
          <div className="bg-[#FAF8F3] border-2 border-[#0A0A0A] p-3.5">
            <div className="font-mono text-[10px] text-[#52504A] font-bold">TOTAL KUOTA</div>
            <div className="font-mono text-2xl font-bold tabular-nums text-[#0A0A0A] mt-0.5">
              {Number(stats?.upstreamLimitTotal ?? 0).toLocaleString('id-ID')}
            </div>
          </div>
          <div className="bg-[#FAF8F3] border-2 border-[#0A0A0A] p-3.5">
            <div className="font-mono text-[10px] text-[#52504A] font-bold">SUDAH TERPAKAI</div>
            <div className="font-mono text-2xl font-bold tabular-nums text-[#D61F26] mt-0.5">
              {Number(stats?.upstreamLimitUsed ?? 0).toLocaleString('id-ID')}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#52504A]">
          <span
            className={`px-2 py-0.5 border border-[#0A0A0A] font-bold ${
              stats?.nexaLoginConfigured ? 'bg-[#E9F7F1] text-[#0F7B53]' : 'bg-[#FFF9E6] text-[#0A0A0A]'
            }`}
          >
            {stats?.nexaLoginConfigured ? 'AUTO-LOGIN: AKTIF' : 'AUTO-LOGIN: BELUM DIATUR'}
          </span>
          <span
            className={`px-2 py-0.5 border border-[#0A0A0A] font-bold ${
              stats?.nexaCookieConfigured ? 'bg-[#E9F7F1] text-[#0F7B53]' : 'bg-[#FAF8F3] text-[#52504A]'
            }`}
          >
            {stats?.nexaCookieConfigured ? 'PHPSESSID: TERPASANG' : 'PHPSESSID: KOSONG'}
          </span>
          {stats?.databaseConnected !== undefined && (
            <span
              className={`px-2 py-0.5 border border-[#0A0A0A] font-bold ${
                stats.databaseConnected ? 'bg-[#E9F7F1] text-[#0F7B53]' : 'bg-[#FEE2E2] text-[#991B1B]'
              }`}
            >
              {stats.databaseConnected ? 'DB: TERHUBUNG' : 'DB: BELUM DIATUR (CLOUDFLARE_*)'}
            </span>
          )}
          {(stats?.nexaLoginConfigured || stats?.nexaCookieConfigured) && (
            <button
              type="button"
              disabled={clearingNexaAuth}
              onClick={handleClearNexaAuth}
              className="px-2 py-0.5 border border-[#D61F26] text-[#D61F26] font-bold hover:bg-[#D61F26] hover:text-white transition-colors cursor-pointer disabled:opacity-60"
            >
              {clearingNexaAuth ? 'Menghapus...' : 'Putuskan Sesi'}
            </button>
          )}
          {stats?.upstreamLimitSyncedAt && (
            <span>
              Terakhir diperbarui: {new Date(stats.upstreamLimitSyncedAt).toLocaleString('id-ID')}
            </span>
          )}
        </div>

        <AutoDismissAlert
          show={Boolean(limitTrackerMsg)}
          messageKey={limitTrackerMsg?.text}
          variant={limitTrackerMsg?.type === 'ok' ? 'ok' : 'err'}
          onDismiss={() => setLimitTrackerMsg(null)}
        >
          {limitTrackerMsg?.text}
        </AutoDismissAlert>

        {/* Unified Auto-Login & Real-Time Quota Sync Form */}
        <form
          onSubmit={handleLoginAndSync}
          className="border-2 border-[#0A0A0A] bg-[#FAF8F3] p-4 space-y-3.5"
        >
          <div className="space-y-0.5">
            <div className="font-mono text-[10px] font-bold text-[#0F7B53] uppercase">
              Satu Jalur Otomatis · Login &amp; Sinkron Real-Time
            </div>
            <div className="font-display text-sm text-[#0A0A0A] break-all">
              Auto-Login {NEXA_DASHBOARD_URL}/login.php
            </div>
            <p className="text-[11px] text-[#52504A] font-medium">
              Isi Username &amp; Password <strong>atau</strong> Cookie PHPSESSID, lalu klik <strong>Login &amp; Sinkron</strong>. Jika data benar, akun langsung terhubung otomatis dan kartu Sisa Limit Server, Total Kuota, serta Sudah Terpakai otomatis berubah real-time mengikuti isi web API Key.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <label className="block font-mono text-[10px] font-bold text-[#0A0A0A]">
                USERNAME NEXA API
              </label>
              <input
                type="text"
                autoComplete="off"
                value={nexaUsernameInput}
                onChange={(e) => setNexaUsernameInput(e.target.value)}
                placeholder={stats?.nexaLoginConfigured ? 'Isi ulang untuk ganti akun...' : 'Username akun Nexa'}
                className="manga-input w-full px-3 py-2 font-mono text-xs bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="block font-mono text-[10px] font-bold text-[#0A0A0A]">
                PASSWORD NEXA API
              </label>
              <div className="relative">
                <input
                  type={showNexaPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={nexaPasswordInput}
                  onChange={(e) => setNexaPasswordInput(e.target.value)}
                  placeholder={stats?.nexaLoginConfigured ? 'Tersimpan terenkripsi' : 'Password akun Nexa'}
                  className="manga-input w-full pl-3 pr-9 py-2 font-mono text-xs bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowNexaPassword((s) => !s)}
                  aria-label="Tampilkan password Nexa"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#52504A] cursor-pointer"
                >
                  {showNexaPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
            <div className="space-y-1">
              <label className="block font-mono text-[10px] font-bold text-[#0A0A0A]">
                COOKIE PHPSESSID
              </label>
              <div className="relative">
                <input
                  type={showCookie ? 'text' : 'password'}
                  value={nexaCookieInput}
                  onChange={(e) => setNexaCookieInput(e.target.value)}
                  placeholder={stats?.nexaCookieConfigured ? 'Terpasang otomatis' : 'PHPSESSID=...'}
                  className="manga-input w-full pl-3 pr-9 py-2 font-mono text-xs bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowCookie((s) => !s)}
                  aria-label="Tampilkan cookie"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#52504A] cursor-pointer"
                >
                  {showCookie ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>

          <div className="pt-0.5">
            <button
              type="submit"
              disabled={savingNexaLogin}
              className="w-full manga-btn-crimson py-2.5 px-4 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {savingNexaLogin ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
              <span>{savingNexaLogin ? 'Menyinkronkan...' : 'Login & Sinkron'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Clean KPI Strip */}
      {stats && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: 'Total Online (User + Admin)',
              value: String(stats.onlineUsers),
              sub: `${stats.regularUsers ?? Math.max(0, stats.onlineUsers - (stats.adminCount ?? 0))} User · ${stats.adminCount ?? 0} Admin`,
              color: 'text-[#0F7B53]',
            },
            {
              label: 'TopUp Pending SeaBank',
              value: String(pendingOrdersCount),
              sub: 'Perlu konfirmasi manual',
              color: pendingOrdersCount > 0 ? 'text-[#D61F26]' : 'text-[#0A0A0A]',
            },
            {
              label: 'Chat Belum Dibaca',
              value: String(stats.unreadAdminChats),
              sub: 'Pesan masuk dari user',
              color: stats.unreadAdminChats > 0 ? 'text-[#D61F26]' : 'text-[#0A0A0A]',
            },
            {
              label: 'Total Limit Beredar',
              value: Number(stats.totalUserLimitsDistributed ?? 0).toLocaleString('id-ID'),
              sub: `${Number(stats.totalUserLimitsUsed ?? 0).toLocaleString('id-ID')} sudah terpakai`,
              color: 'text-[#0A0A0A]',
            },
          ].map((item) => (
            <div key={item.label} className="manga-panel p-5 flex flex-col justify-between gap-1.5">
              <span className="font-mono text-[10px] font-bold text-[#52504A] uppercase">{item.label}</span>
              <span className={`font-mono text-2xl sm:text-3xl font-bold tabular-nums ${item.color}`}>
                {item.value}
              </span>
              <span className="font-mono text-[10px] text-[#52504A]">{item.sub}</span>
            </div>
          ))}
        </section>
      )}

      {/* Pending & History Manual SeaBank TopUp Orders */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-display text-2xl text-[#0A0A0A]">
            <Coins className="w-5 h-5 text-[#D61F26]" />
            <span>Konfirmasi TopUp SeaBank ({pendingOrdersCount} Pending)</span>
          </div>
        </div>

        <div className="manga-panel overflow-hidden">
          {topupOrders.length === 0 ? (
            <div className="p-8 text-center text-xs font-mono text-[#52504A]">
              Belum ada pengajuan TopUp Limit dari user.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#0A0A0A] text-[#FAF8F3] font-mono border-b-2 border-[#0A0A0A]">
                  <tr>
                    <th className="py-3 px-4 text-left font-bold">USER &amp; PENGIRIM</th>
                    <th className="py-3 px-4 text-left font-bold">PAKET</th>
                    <th className="py-3 px-4 text-left font-bold">BUKTI FOTO</th>
                    <th className="py-3 px-4 text-left font-bold">HARGA</th>
                    <th className="py-3 px-4 text-left font-bold">STATUS</th>
                    <th className="py-3 px-4 text-right font-bold">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0A0A0A]/15 bg-[#FFFFFF]">
                  {topupOrders.map((order) => {
                    const busy = processingOrderId === order.id;
                    return (
                      <tr key={order.id} className="hover:bg-[#FAF8F3]">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-bold text-[#0A0A0A]">{order.name}</div>
                          <div className="font-mono text-[11px] text-[#52504A]">{order.email}</div>
                          <div className="font-mono text-[10px] text-[#0F7B53] font-bold">
                            Pengirim: {order.senderName || '—'} · {order.paymentMethod === 'qris' ? 'QRIS' : 'SeaBank'}
                            {order.note ? ` · ${order.note}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-display text-sm text-[#0A0A0A]">{order.packageName}</div>
                          <div className="font-mono text-[11px] font-bold text-[#D61F26]">
                            +{order.limitAmount.toLocaleString('id-ID')} Limit
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {order.proofImage ? (
                            <button
                              type="button"
                              onClick={() => setProofLightbox(order.proofImage || null)}
                              className="group relative w-12 h-12 border-2 border-[#0A0A0A] overflow-hidden cursor-pointer bg-[#FAF8F3] block"
                              title="Klik untuk memperbesar bukti transfer"
                            >
                              <img
                                src={order.proofImage}
                                alt="Bukti transfer user"
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                                <ZoomIn className="w-4 h-4" />
                              </span>
                            </button>
                          ) : (
                            <span className="font-mono text-[10px] text-[#9E9B93]">Tidak ada</span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-mono font-bold text-[#0A0A0A]">
                          Rp {order.priceIdr.toLocaleString('id-ID')}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-mono text-[10px] font-bold uppercase">
                          <span
                            className={`px-2 py-1 border-2 border-[#0A0A0A] ${
                              order.status === 'approved'
                                ? 'bg-[#0F7B53] text-white'
                                : order.status === 'rejected'
                                ? 'bg-[#D61F26] text-white'
                                : 'bg-[#FFF3CD] text-[#0A0A0A]'
                            }`}
                          >
                            {order.status === 'approved'
                              ? 'DISETUJUI'
                              : order.status === 'rejected'
                              ? 'DITOLAK'
                              : 'PENDING'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {order.status === 'pending' ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleProcessTopUp(order, 'approve')}
                                className="px-3 py-1.5 bg-[#0F7B53] text-white border-2 border-[#0A0A0A] font-mono text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                              >
                                {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                                <span>Setujui</span>
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleProcessTopUp(order, 'reject')}
                                className="px-3 py-1.5 bg-[#FFFFFF] text-[#D61F26] border-2 border-[#0A0A0A] font-mono text-[10px] font-bold hover:bg-[#D61F26] hover:text-white cursor-pointer disabled:opacity-60"
                              >
                                Tolak
                              </button>
                            </div>
                          ) : (
                            <span className="font-mono text-[10px] text-[#52504A]">Selesai</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* User Management Table */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-display text-2xl text-[#0A0A0A]">
            <Users className="w-5 h-5 text-[#D61F26]" />
            <span>Daftar User &amp; Kelola Limit ({filteredUsers.length})</span>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#0A0A0A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Cari nama atau email user..."
              className="manga-input w-full pl-9 pr-3 py-2 text-xs font-medium"
            />
          </div>
        </div>

        <div className="manga-panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#0A0A0A] text-[#FAF8F3] font-mono border-b-2 border-[#0A0A0A]">
                <tr>
                  <th className="py-3 px-4 text-left font-bold">USER &amp; EMAIL</th>
                  <th className="py-3 px-4 text-left font-bold">SISA LIMIT</th>
                  <th className="py-3 px-4 text-left font-bold">REQUEST / DIPAKAI</th>
                  <th className="py-3 px-4 text-left font-bold">SALURAN</th>
                  <th className="py-3 px-4 text-right font-bold">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0A0A0A]/15 bg-[#FFFFFF]">
                {filteredUsers.map((u) => (
                  <tr key={u.email} className="hover:bg-[#FAF8F3]">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 border border-[#0A0A0A] bg-[#19C37D]"
                          title="Status Online (Tetap aktif hingga akun dihapus permanen)"
                        />
                        <div>
                          <div className="font-bold text-[#0A0A0A] flex items-center gap-1.5">
                            <span>{u.name}</span>
                            {u.isAdmin && (
                              <span className="px-1.5 py-0.5 bg-[#D61F26] text-white font-mono text-[9px]">
                                OWNER
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-[11px] text-[#52504A]">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-mono font-bold tabular-nums">
                      {u.isAdmin ? (
                        <span className="text-[#0F7B53]">
                          {Number(stats?.upstreamLimitRemaining ?? 0).toLocaleString('id-ID')} /{' '}
                          {Number(stats?.upstreamLimitTotal ?? 0).toLocaleString('id-ID')}
                        </span>
                      ) : (
                        <span className={u.limitBalance > 0 ? 'text-[#0A0A0A]' : 'text-[#D61F26]'}>
                          {u.limitBalance.toLocaleString('id-ID')}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-[#35332E] tabular-nums">
                      {u.totalRequests.toLocaleString('id-ID')} req · {u.totalLimitUsed.toLocaleString('id-ID')} pakai
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] font-bold">
                      <span className={u.channelJoined ? 'text-[#0F7B53]' : 'text-[#D61F26]'}>
                        {u.channelJoined ? 'Bergabung' : 'Belum'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {u.isAdmin ? (
                          <span className="px-2.5 py-1 bg-[#ECEAE3] text-[#52504A] border-2 border-[#0A0A0A] font-mono text-[10px] font-bold">
                            AKUN PEMILIK
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setLimitTarget(u);
                                setLimitAction('add');
                                setLimitAmount('3000');
                              }}
                              className="px-2.5 py-1.5 bg-[#0F7B53] text-white border-2 border-[#0A0A0A] font-mono text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
                              title="Tambah / Kurangi / Reset Limit"
                            >
                              <Coins className="w-3 h-3" />
                              <span>Limit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setNotifTarget(u.email);
                                setNotifTitle('Info dari Admin GalaxyHub');
                                setNotifBody(`Halo ${u.name}, `);
                                setNotifOpen(true);
                              }}
                              className="px-2.5 py-1.5 bg-[#FFFFFF] text-[#0A0A0A] border-2 border-[#0A0A0A] font-mono text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-[#ECEAE3]"
                            >
                              <Bell className="w-3 h-3" />
                              <span>Notif</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenChatWithUser(u.email)}
                              className="px-2.5 py-1.5 bg-[#0A0A0A] text-white border-2 border-[#0A0A0A] font-mono text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span>Chat</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTargetEmail(u.email)}
                              className="p-1.5 bg-[#FFFFFF] text-[#D61F26] border-2 border-[#0A0A0A] hover:bg-[#D61F26] hover:text-white cursor-pointer"
                              title="Hapus Akun User Permanen"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Global Notification Manager (ONLY Admin can delete notifications across ALL users) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-display text-2xl text-[#0A0A0A]">
            <Bell className="w-5 h-5 text-[#D61F26]" />
            <span>Kelola Notifikasi Global ({recentNotifications.length})</span>
          </div>
          {recentNotifications.length > 0 && (
            <button
              type="button"
              disabled={clearingAllNotifs}
              onClick={handleClearAllNotificationsGlobal}
              className="manga-btn-crimson px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 self-start sm:self-center"
            >
              {clearingAllNotifs ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
              <span>Hapus Semua Notifikasi Global</span>
            </button>
          )}
        </div>

        <div className="manga-panel overflow-hidden">
          {recentNotifications.length === 0 ? (
            <div className="p-8 text-center text-xs font-mono text-[#52504A]">
              Tidak ada notifikasi aktif. Broadcast pengumuman akan muncul di sini.
            </div>
          ) : (
            <ul className="divide-y divide-[#0A0A0A]/15 bg-[#FFFFFF]">
              {recentNotifications.map((n) => {
                const isBroadcast = n.id.startsWith('ntf_bc_');
                const busy = deletingNotifId === n.id;
                return (
                  <li
                    key={n.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF8F3]"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm text-[#0A0A0A]">{n.title}</span>
                        <span
                          className={`px-1.5 py-0.5 border border-[#0A0A0A] font-mono text-[9px] font-bold uppercase ${
                            isBroadcast ? 'bg-[#D61F26] text-white' : 'bg-[#ECEAE3] text-[#0A0A0A]'
                          }`}
                        >
                          {isBroadcast ? 'BROADCAST SEMUA USER' : n.recipient}
                        </span>
                      </div>
                      <p className="text-xs text-[#35332E] leading-relaxed">{n.body}</p>
                      <div className="font-mono text-[10px] text-[#52504A]">
                        {new Date(n.createdAt).toLocaleString('id-ID')}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDeleteNotificationGlobal(n.id)}
                      className="px-3 py-1.5 bg-[#FFFFFF] text-[#D61F26] border-2 border-[#0A0A0A] hover:bg-[#D61F26] hover:text-white font-mono text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 self-start sm:self-center disabled:opacity-60"
                    >
                      {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                      <span>{isBroadcast ? 'Hapus Semua User' : 'Hapus'}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
      </motion.div>

      {/* Limit Editor Modal */}
      <AnimatePresence>
        {limitTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="fixed inset-0 z-50 bg-[#0A0A0A]/82 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setLimitTarget(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ type: 'spring', stiffness: 460, damping: 34, mass: 0.72 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md manga-panel bg-[#FAF8F3] overflow-hidden will-change-transform"
            >
            <div className="bg-[#0A0A0A] text-white px-5 py-3.5 flex items-center justify-between">
              <div className="font-display text-base">Kelola Limit User</div>
              <button
                type="button"
                onClick={() => setLimitTarget(null)}
                className="p-1 text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleUpdateUserLimit} className="p-5 space-y-4">
              <div className="bg-[#FFFFFF] border-2 border-[#0A0A0A] p-3 text-xs space-y-1">
                <div className="font-bold text-[#0A0A0A]">{limitTarget.name}</div>
                <div className="font-mono text-[11px] text-[#52504A]">{limitTarget.email}</div>
                <div className="font-mono text-[11px] font-bold text-[#0F7B53]">
                  Sisa Limit Saat Ini: {limitTarget.limitBalance.toLocaleString('id-ID')}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'add', label: 'Tambah Limit', icon: Plus },
                    { id: 'subtract', label: 'Kurangi Limit', icon: Minus },
                    { id: 'set', label: 'Atur Jumlah', icon: Save },
                    { id: 'reset', label: 'Reset ke 0', icon: RotateCcw },
                  ] as const
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = limitAction === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLimitAction(opt.id)}
                      className={`px-3 py-2 text-xs font-bold border-2 border-[#0A0A0A] inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        active ? 'bg-[#D61F26] text-white' : 'bg-[#FFFFFF] text-[#0A0A0A]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              {limitAction !== 'reset' && (
                <div className="space-y-2">
                  <label className="block font-mono text-[11px] font-bold text-[#0A0A0A]">
                    Jumlah Limit
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={limitAmount}
                    onChange={(e) => setLimitAmount(e.target.value)}
                    className="manga-input w-full px-3 py-2 font-mono text-sm font-bold"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {['100', '1000', '3000', '5000', '10000'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setLimitAmount(preset)}
                        className="px-2.5 py-1 bg-[#FFFFFF] border-2 border-[#0A0A0A] font-mono text-[10px] font-bold hover:bg-[#ECEAE3] cursor-pointer"
                      >
                        {Number(preset).toLocaleString('id-ID')}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(() => {
                const amt = Math.max(0, Math.floor(Number(limitAmount) || 0));
                const cur = Math.max(0, limitTarget.limitBalance);
                const preview =
                  limitAction === 'reset'
                    ? 0
                    : limitAction === 'set'
                    ? amt
                    : limitAction === 'subtract'
                    ? Math.max(0, cur - amt)
                    : cur + amt;
                return (
                  <div className="bg-[#FFF9E6] border-2 border-[#0A0A0A] px-3 py-2 flex items-center justify-between text-xs font-mono font-bold">
                    <span className="text-[#52504A]">SISA LIMIT BARU:</span>
                    <span className="text-[#0A0A0A] tabular-nums">
                      {preview.toLocaleString('id-ID')}
                    </span>
                  </div>
                );
              })()}

              <button
                type="submit"
                disabled={savingLimit}
                className="w-full manga-btn-ink py-2.5 text-xs inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {savingLimit ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>
                  {limitAction === 'reset' ? 'Konfirmasi Reset Limit ke 0' : 'Simpan Perubahan Limit'}
                </span>
              </button>
            </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Send Notification Modal */}
      <AnimatePresence>
        {notifOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="fixed inset-0 z-50 bg-[#0A0A0A]/82 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setNotifOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ type: 'spring', stiffness: 460, damping: 34, mass: 0.72 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md manga-panel bg-[#FAF8F3] overflow-hidden will-change-transform"
            >
            <div className="bg-[#0A0A0A] text-white px-5 py-3.5 flex items-center justify-between">
              <div className="font-display text-base">
                {notifTarget === 'all' ? 'Broadcast Semua User' : 'Kirim Notifikasi'}
              </div>
              <button
                type="button"
                onClick={() => setNotifOpen(false)}
                className="p-1 text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSendNotification} className="p-5 space-y-4">
              <div className="font-mono text-[11px] font-bold text-[#52504A]">
                Target:{' '}
                <span className="text-[#0A0A0A]">
                  {notifTarget === 'all' ? 'Semua User Terdaftar' : notifTarget}
                </span>
              </div>
              <input
                type="text"
                required
                value={notifTitle}
                onChange={(e) => setNotifTitle(e.target.value)}
                placeholder="Judul pengumuman..."
                className="manga-input w-full px-3 py-2 text-sm font-bold"
              />
              <textarea
                rows={3}
                required
                value={notifBody}
                onChange={(e) => setNotifBody(e.target.value)}
                placeholder="Isi pesan notifikasi..."
                className="manga-input w-full px-3 py-2 text-sm font-medium resize-none"
              />
              <button
                type="submit"
                disabled={sendingNotif}
                className="w-full manga-btn-ink py-2.5 text-xs inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {sendingNotif ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>Kirim Notifikasi</span>
              </button>
            </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Confirm Modal */}
      <AnimatePresence>
        {deleteTargetEmail && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="fixed inset-0 z-50 bg-[#0A0A0A]/82 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setDeleteTargetEmail(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ type: 'spring', stiffness: 460, damping: 34, mass: 0.72 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm manga-panel bg-[#FAF8F3] p-5 space-y-4 will-change-transform"
            >
              <div className="font-display text-lg text-[#D61F26]">Hapus Akun Permanen?</div>
              <p className="text-xs text-[#35332E] leading-relaxed">
                Akun <strong>{deleteTargetEmail}</strong> beserta seluruh datanya akan dihapus permanen. Jumlah Online real-time akan otomatis berkurang.
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTargetEmail(null)}
                  className="manga-btn-paper px-4 py-2 text-xs cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => handleDeleteUser(deleteTargetEmail)}
                  className="manga-btn-crimson px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Ya, Hapus</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Proof Image Lightbox Modal */}
      <AnimatePresence>
        {proofLightbox && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            onClick={() => setProofLightbox(null)}
            className="fixed inset-0 z-50 bg-[#0A0A0A]/90 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Bukti Transfer User"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 460, damping: 34, mass: 0.72 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-2xl max-h-[88vh] bg-[#FAF8F3] border-[3px] border-[#0A0A0A] shadow-[8px_8px_0px_#D61F26] p-2 will-change-transform"
            >
              <button
                type="button"
                onClick={() => setProofLightbox(null)}
                aria-label="Tutup preview"
                className="absolute -top-3 -right-3 w-9 h-9 bg-[#D61F26] text-white border-2 border-[#0A0A0A] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <img
                src={proofLightbox}
                alt="Bukti Transfer User"
                className="max-h-[82vh] w-auto object-contain border border-[#0A0A0A]"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

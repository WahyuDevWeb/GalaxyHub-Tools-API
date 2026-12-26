import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { motion, AnimatePresence, useScroll, useSpring, useTransform } from 'framer-motion';
import {
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  Bookmark,
  Coins,
  ExternalLink,
  LogOut,
  Menu,
  MessageSquare,
  MoreVertical,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  auth,
  deleteUserAccountPermanently,
  ensureUserProfile,
  getRedirectUser,
  loadFavoriteToolIds,
  loadUserLogs,
  recordToolUsage,
  saveUserApiKey,
  saveUserChannelJoined,
  setFavoriteTool,
  signOutFirebase,
  testConnection,
  type ToolLogRecord,
} from './firebase';
import {
  buildCategories,
  CATEGORIES,
  mapNexaEndpointToTool,
  TOOLS_CATALOG,
  type ToolCategoryId,
  type ToolDef,
} from './data/toolsCatalog';
import { type NexaEndpointDef } from './data/nexaEndpoints';
import { ASSETS, DEVELOPER, SOCIAL_LINKS } from './data/developer';
import { VideoBackground } from './components/VideoBackground';
import { BrandSplash } from './components/BrandSplash';
import { AuthGate, type AuthSessionUser, type PendingGoogleAuth } from './components/AuthGate';
import { ChannelJoinGate, clearChannelOpenedState } from './components/ChannelJoinGate';
import { DeleteAccountModal } from './components/DeleteAccountModal';
import { ToolRunnerModal } from './components/ToolRunnerModal';
import { ApiDocsView } from './components/ApiDocsView';
import { AboutDeveloperSection } from './components/AboutDeveloperSection';
import { NotificationBell, type AppNotificationItem } from './components/NotificationBell';
import { LiveChatDrawer } from './components/LiveChatDrawer';
import { AdminDashboardView } from './components/AdminDashboardView';
import { TopUpView } from './components/TopUpView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PullToRefresh } from './components/PullToRefresh';

type AppView = 'overview' | 'tools' | 'api' | 'topup' | 'saved' | 'about' | 'admin';

const SESSION_TOKEN_STORAGE = 'gh_token';
const SESSION_USER_STORAGE = 'gh_user_cache';
const CHANNEL_GATE_SESSION_KEY = 'gh_channel_gate_ok';

const BASE_NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'tools', label: 'Tools' },
  { id: 'api', label: 'API Docs' },
  { id: 'topup', label: 'TopUp' },
  { id: 'saved', label: 'Saved' },
  { id: 'about', label: 'About' },
];

function hasChannelGatePassedForSession(email?: string | null): boolean {
  if (!email) return false;
  try {
    return window.sessionStorage.getItem(CHANNEL_GATE_SESSION_KEY) === email.trim().toLowerCase();
  } catch {
    return false;
  }
}

function markChannelGatePassedForSession(email: string) {
  try {
    window.sessionStorage.setItem(CHANNEL_GATE_SESSION_KEY, email.trim().toLowerCase());
  } catch {
    // Ignore storage errors
  }
}

function clearChannelGateSession() {
  try {
    window.sessionStorage.removeItem(CHANNEL_GATE_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

function readStoredToken(): string {
  try {
    return window.localStorage.getItem(SESSION_TOKEN_STORAGE) || '';
  } catch {
    return '';
  }
}

function readStoredUser(): AuthSessionUser | null {
  try {
    const raw = window.localStorage.getItem(SESSION_USER_STORAGE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSessionUser;
    if (parsed && parsed.email) return parsed;
    return null;
  } catch {
    return null;
  }
}

function persistSessionLocally(token: string, user: AuthSessionUser) {
  try {
    if (token) window.localStorage.setItem(SESSION_TOKEN_STORAGE, token);
    window.localStorage.setItem(SESSION_USER_STORAGE, JSON.stringify(user));
  } catch {
    // Ignore storage quota errors
  }
}

function clearLocalSession() {
  try {
    window.localStorage.removeItem(SESSION_TOKEN_STORAGE);
    window.localStorage.removeItem(SESSION_USER_STORAGE);
  } catch {
    // Ignore storage errors
  }
  clearChannelGateSession();
}

export default function App() {
  const { scrollYProgress } = useScroll();
  const scrollBarScale = useSpring(scrollYProgress, {
    stiffness: 420,
    damping: 36,
    restDelta: 0.001,
  });
  const heroSideParallaxY = useTransform(scrollYProgress, [0, 0.35], [0, -24]);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const showScrollTopRef = useRef(false);

  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 360;
      if (next !== showScrollTopRef.current) {
        showScrollTopRef.current = next;
        setShowScrollTop(next);
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const [authReady, setAuthReady] = useState(false);
  const [splashMounted, setSplashMounted] = useState(true);
  const handleSplashFinished = useCallback(() => setSplashMounted(false), []);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [firebaseToken, setFirebaseToken] = useState<string>('');
  const [otpToken, setOtpToken] = useState<string>(() => readStoredToken());
  const [sessionUser, setSessionUser] = useState<AuthSessionUser | null>(() => readStoredUser());
  const [pendingGoogleAuth, setPendingGoogleAuth] = useState<PendingGoogleAuth | null>(null);
  const googlePopupBusyRef = useRef(false);
  const [channelGateConfirmed, setChannelGateConfirmed] = useState<boolean>(() => {
    const stored = readStoredUser();
    return Boolean(stored && hasChannelGatePassedForSession(stored.email));
  });
  const sessionUserRef = useRef<AuthSessionUser | null>(sessionUser);
  const pollInFlightRef = useRef(false);
  const limitVersionRef = useRef<number>(Number(sessionUser?.limitVersion ?? 0));
  const lastLocalLimitMutationAtRef = useRef<number>(0);
  useEffect(() => {
    sessionUserRef.current = sessionUser;
    if (sessionUser) {
      if (typeof sessionUser.limitVersion === 'number' && sessionUser.limitVersion > limitVersionRef.current) {
        limitVersionRef.current = sessionUser.limitVersion;
      }
      persistSessionLocally(otpToken || readStoredToken(), sessionUser);
    }
  }, [sessionUser, otpToken]);

  const [view, setView] = useState<AppView>('overview');
  const [category, setCategory] = useState<'all' | ToolCategoryId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTool, setActiveTool] = useState<ToolDef | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dotsMenuOpen, setDotsMenuOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatTargetEmail, setChatTargetEmail] = useState<string>('');
  const dotsMenuRef = useRef<HTMLDivElement | null>(null);

  const [favorites, setFavorites] = useState<string[]>([]);
  const [logs, setLogs] = useState<ToolLogRecord[]>([]);
  const [presence, setPresence] = useState<{
    onlineCount: number;
    userCount?: number;
    adminCount?: number;
    totalRegistered: number;
    updatedAt?: number;
  } | null>(() => {
    try {
      const raw = window.sessionStorage.getItem('gh_presence_cache');
      if (!raw) return null;
      const parsed = JSON.parse(raw) as {
        onlineCount?: number;
        userCount?: number;
        adminCount?: number;
        totalRegistered?: number;
        updatedAt?: number;
      };
      if (parsed && typeof parsed.onlineCount === 'number' && parsed.onlineCount >= 0) {
        return {
          onlineCount: parsed.onlineCount,
          userCount: typeof parsed.userCount === 'number' ? parsed.userCount : undefined,
          adminCount: typeof parsed.adminCount === 'number' ? parsed.adminCount : undefined,
          totalRegistered:
            typeof parsed.totalRegistered === 'number' ? parsed.totalRegistered : parsed.onlineCount,
          updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
        };
      }
      return null;
    } catch {
      return null;
    }
  });
  const lastPresenceUpdatedAtRef = useRef<number>(0);
  const presenceInFlightRef = useRef<boolean>(false);
  const applyPresenceSnapshot = useCallback(
    (incoming: {
      onlineCount?: number;
      userCount?: number;
      adminCount?: number;
      totalRegistered?: number;
      updatedAt?: number;
    } | null | undefined) => {
      if (!incoming || typeof incoming.onlineCount !== 'number' || !Number.isFinite(incoming.onlineCount)) {
        return;
      }
      const nextTs = typeof incoming.updatedAt === 'number' ? incoming.updatedAt : 0;
      if (nextTs > 0 && lastPresenceUpdatedAtRef.current > 0 && nextTs < lastPresenceUpdatedAtRef.current) {
        return;
      }
      if (nextTs > lastPresenceUpdatedAtRef.current) {
        lastPresenceUpdatedAtRef.current = nextTs;
      }
      const nextOnline = Math.max(0, Math.floor(incoming.onlineCount));
      const nextTotal =
        typeof incoming.totalRegistered === 'number'
          ? Math.max(0, Math.floor(incoming.totalRegistered))
          : nextOnline;
      const nextUsers =
        typeof incoming.userCount === 'number' ? Math.max(0, Math.floor(incoming.userCount)) : undefined;
      const nextAdmins =
        typeof incoming.adminCount === 'number' ? Math.max(0, Math.floor(incoming.adminCount)) : undefined;
      setPresence((prev) => {
        if (
          prev &&
          prev.onlineCount === nextOnline &&
          prev.totalRegistered === nextTotal &&
          prev.userCount === nextUsers &&
          prev.adminCount === nextAdmins
        ) {
          return prev;
        }
        const nextObj = {
          onlineCount: nextOnline,
          userCount: nextUsers,
          adminCount: nextAdmins,
          totalRegistered: nextTotal,
          updatedAt: nextTs || Date.now(),
        };
        try {
          window.sessionStorage.setItem('gh_presence_cache', JSON.stringify(nextObj));
        } catch {
          // Ignore storage error
        }
        return nextObj;
      });
    },
    []
  );
  const [notifications, setNotifications] = useState<AppNotificationItem[]>([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const notifBootstrappedRef = useRef(false);

  // Dynamic synced catalog (ALL 154+ NexaDev endpoints exclusively from api.nexadev.my.id)
  const [toolsCatalog, setToolsCatalog] = useState<ToolDef[]>(TOOLS_CATALOG);
  const [categoriesList, setCategoriesList] = useState(CATEGORIES);
  const [globalKeyReady, setGlobalKeyReady] = useState(false);
  const [adminOnline24h, setAdminOnline24h] = useState<boolean>(true);
  const [aiAutoReplyEnabled, setAiAutoReplyEnabled] = useState<boolean>(false);
  const [adminLimit, setAdminLimit] = useState<{
    total: number;
    used: number;
    remaining: number;
  } | null>(null);

  const lastCatalogSyncRef = useRef<string | null>(null);
  const toolsCountRef = useRef<number>(TOOLS_CATALOG.length);
  useEffect(() => {
    toolsCountRef.current = toolsCatalog.length;
  }, [toolsCatalog.length]);

  const refreshCatalog = useCallback(async () => {
    try {
      const resp = await fetch('/api/gateway/catalog', { cache: 'no-store' });
      if (resp.ok) {
        const data = await resp.json();
        if (Array.isArray(data.endpoints) && data.endpoints.length > 0) {
          const mapped = (data.endpoints as NexaEndpointDef[]).map(mapNexaEndpointToTool);
          setToolsCatalog(mapped);
          toolsCountRef.current = mapped.length;
        }
        if (Array.isArray(data.folders) && data.folders.length > 0) {
          setCategoriesList(buildCategories(data.folders as string[]));
        }
        if (typeof data.globalKeyReady === 'boolean') {
          setGlobalKeyReady((prev) => (prev === data.globalKeyReady ? prev : data.globalKeyReady));
        }
        if (typeof data.lastSyncAt === 'string' || data.lastSyncAt === null) {
          lastCatalogSyncRef.current = data.lastSyncAt;
        }
      }
    } catch {
      // Keep baseline catalog intact offline
    }
    try {
      const sResp = await fetch('/api/auth/status', { cache: 'no-store' });
      if (sResp.ok) {
        const sData = await sResp.json();
        if (typeof sData.globalKeyReady === 'boolean') {
          setGlobalKeyReady((prev) => (prev === sData.globalKeyReady ? prev : sData.globalKeyReady));
        }
        if (typeof sData.adminOnline24h === 'boolean') {
          setAdminOnline24h((prev) => (prev === sData.adminOnline24h ? prev : sData.adminOnline24h));
          setAiAutoReplyEnabled((prev) => (prev === !sData.adminOnline24h ? prev : !sData.adminOnline24h));
        }
        if (typeof sData.lastSyncAt === 'string' || sData.lastSyncAt === null) {
          lastCatalogSyncRef.current = sData.lastSyncAt;
        }
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  // Real-time sync for Admin Online/AI status, Server API Key readiness, and catalog updates across ALL users & Admin tabs
  const sessionEmailKey = sessionUser?.email || '';
  useEffect(() => {
    if (!sessionEmailKey) return;
    let active = true;
    const pollAdminLive = async () => {
      if (pollInFlightRef.current) return;
      pollInFlightRef.current = true;
      const pollStartedAt = Date.now();
      try {
        try {
          const resp = await fetch('/api/status/admin-live', { cache: 'no-store' });
          if (resp.ok) {
            const data = await resp.json();
            if (!active) return;
            if (typeof data.adminOnline24h === 'boolean') {
              const nextOnline = data.adminOnline24h;
              setAdminOnline24h((prev) => (prev === nextOnline ? prev : nextOnline));
              setAiAutoReplyEnabled((prev) => (prev === !nextOnline ? prev : !nextOnline));
            }
            if (typeof data.globalKeyReady === 'boolean') {
              setGlobalKeyReady((prev) => (prev === data.globalKeyReady ? prev : data.globalKeyReady));
            }
            const serverSyncAt = typeof data.lastSyncAt === 'string' ? data.lastSyncAt : null;
            const countChanged =
              typeof data.totalEndpoints === 'number' && data.totalEndpoints !== toolsCountRef.current;
            const syncChanged =
              serverSyncAt !== null && lastCatalogSyncRef.current !== null && serverSyncAt !== lastCatalogSyncRef.current;
            if (countChanged || syncChanged) {
              refreshCatalog();
            } else if (serverSyncAt !== null && lastCatalogSyncRef.current === null) {
              lastCatalogSyncRef.current = serverSyncAt;
            }
          }
        } catch {
          // Ignore transient errors
        }

        // Sync active user's live limit balance & API key straight from server (reflects Admin add/subtract/set/reset immediately!)
        try {
          const meHeaders: Record<string, string> = { 'X-Requested-With': 'GalaxyHub' };
          const storedTok = readStoredToken();
          if (storedTok) {
            meHeaders.Authorization = `Bearer ${storedTok}`;
          } else if (auth.currentUser) {
            const freshIdToken = await auth.currentUser.getIdToken().catch(() => '');
            if (freshIdToken) meHeaders.Authorization = `Bearer ${freshIdToken}`;
          }
          const meResp = await fetch('/api/auth/me', {
            cache: 'no-store',
            credentials: 'same-origin',
            headers: meHeaders,
          });
          if (meResp.status === 401 && active) {
            const curEmail = sessionUserRef.current?.email;
            clearChannelOpenedState(curEmail);
            clearLocalSession();
            limitVersionRef.current = 0;
            setChannelGateConfirmed(false);
            setOtpToken('');
            setSessionUser(null);
            setFavorites([]);
            setLogs([]);
            setActiveTool(null);
            return;
          }
          // Never log out on HTTP 503 or transient server errors
          if (meResp.ok && active) {
            const meData = await meResp.json();
            if (meData?.presence) {
              applyPresenceSnapshot(meData.presence);
            }
            if (meData?.user) {
              const srv = meData.user as AuthSessionUser;
              const srvVersion = Number(srv.limitVersion ?? 0);
              const mutatedDuringFlight = lastLocalLimitMutationAtRef.current > pollStartedAt;
              const isStaleVersion =
                srvVersion > 0 && limitVersionRef.current > 0 && srvVersion < limitVersionRef.current;
              setSessionUser((prev) => {
                if (!prev) return prev;
                if (prev.email.toLowerCase() !== String(srv.email || '').toLowerCase()) return prev;
                const acceptLimit = !mutatedDuringFlight && !isStaleVersion;
                if (acceptLimit && srvVersion > limitVersionRef.current) {
                  limitVersionRef.current = srvVersion;
                }
                const nextLimit = srv.isAdmin
                  ? 999999
                  : acceptLimit
                  ? Math.max(0, Number(srv.limitBalance ?? 0))
                  : Math.max(0, Number(prev.limitBalance ?? 0));
                const nextUsed = acceptLimit
                  ? Math.max(0, Number(srv.totalLimitUsed ?? 0))
                  : Math.max(0, Number(prev.totalLimitUsed ?? 0));
                const nextLimitVersion = acceptLimit
                  ? Math.max(Number(prev.limitVersion ?? 0), srvVersion)
                  : Number(prev.limitVersion ?? 0);
                const nextReq = Math.max(Number(prev.totalRequests ?? 0), Number(srv.totalRequests ?? 0));
                const nextApiKey = srv.apiKey || prev.apiKey;
                const nextNexaKey = srv.isAdmin ? srv.nexaApiKey || prev.nexaApiKey : '';
                const nextJoined = Boolean(srv.channelJoined || prev.channelJoined);
                if (
                  prev.limitBalance === nextLimit &&
                  prev.totalLimitUsed === nextUsed &&
                  Number(prev.limitVersion ?? 0) === nextLimitVersion &&
                  prev.totalRequests === nextReq &&
                  prev.apiKey === nextApiKey &&
                  prev.nexaApiKey === nextNexaKey &&
                  prev.channelJoined === nextJoined &&
                  prev.isAdmin === Boolean(srv.isAdmin)
                ) {
                  return prev;
                }
                const merged: AuthSessionUser = {
                  ...prev,
                  apiKey: nextApiKey,
                  nexaApiKey: nextNexaKey,
                  channelJoined: nextJoined,
                  limitBalance: nextLimit,
                  totalLimitUsed: nextUsed,
                  limitVersion: nextLimitVersion,
                  totalRequests: nextReq,
                  isAdmin: Boolean(srv.isAdmin),
                  role: srv.role === 'admin' ? 'admin' : 'user',
                };
                persistSessionLocally(storedTok, merged);
                return merged;
              });
            }
            if (sessionUserRef.current?.isAdmin) {
              try {
                const limResp = await fetch('/api/admin/nexa-limit', {
                  cache: 'no-store',
                  credentials: 'same-origin',
                  headers: meHeaders,
                });
                if (limResp.ok && active) {
                  const limData = await limResp.json();
                  if (limData?.ok && typeof limData.remaining === 'number' && typeof limData.total === 'number') {
                    setAdminLimit((prev) =>
                      prev &&
                      prev.total === Number(limData.total) &&
                      prev.used === Number(limData.used ?? 0) &&
                      prev.remaining === Number(limData.remaining)
                        ? prev
                        : {
                            total: Number(limData.total),
                            used: Number(limData.used ?? 0),
                            remaining: Number(limData.remaining),
                          }
                    );
                  }
                }
              } catch {
                // Ignore transient limit poll error
              }
            }
          }
        } catch {
          // Ignore transient errors
        }
      } finally {
        pollInFlightRef.current = false;
      }
    };
    pollAdminLive();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        pollAdminLive();
      }
    }, 10_000);
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        pollAdminLive();
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [sessionEmailKey, refreshCatalog]);

  // Close 3-dot menu on outside click
  useEffect(() => {
    if (!dotsMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (dotsMenuRef.current && !dotsMenuRef.current.contains(e.target as Node)) {
        setDotsMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [dotsMenuOpen]);

  // Accurate combined online presence (Users + Admin = 1 total) backed directly by PostgreSQL
  useEffect(() => {
    if (!sessionEmailKey) {
      setPresence(null);
      lastPresenceUpdatedAtRef.current = 0;
      try {
        window.sessionStorage.removeItem('gh_presence_cache');
      } catch {
        // Ignore storage error
      }
      return;
    }

    let active = true;
    const sendHeartbeat = async () => {
      if (presenceInFlightRef.current) return;
      presenceInFlightRef.current = true;
      try {
        const headers: Record<string, string> = { 'X-Requested-With': 'GalaxyHub' };
        const storedTok = readStoredToken();
        if (storedTok) {
          headers.Authorization = `Bearer ${storedTok}`;
        } else if (otpToken) {
          headers.Authorization = `Bearer ${otpToken}`;
        } else if (auth.currentUser) {
          const fresh = await auth.currentUser.getIdToken().catch(() => firebaseToken);
          if (fresh) headers.Authorization = `Bearer ${fresh}`;
        } else if (firebaseToken) {
          headers.Authorization = `Bearer ${firebaseToken}`;
        }
        const resp = await fetch('/api/presence/heartbeat', {
          method: 'POST',
          cache: 'no-store',
          credentials: 'same-origin',
          headers,
        });
        if (!resp.ok) return;
        const data = await resp.json();
        if (active && !data?.presenceUnavailable) {
          applyPresenceSnapshot(data);
        }
      } catch {
        // Keep current accurate count intact on transient errors
      } finally {
        presenceInFlightRef.current = false;
      }
    };

    sendHeartbeat();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        sendHeartbeat();
      }
    }, 25_000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        sendHeartbeat();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [sessionEmailKey, otpToken, firebaseToken, applyPresenceSnapshot]);

  useEffect(() => {
    testConnection();
    // Complete pending redirect login fallback (used when popups are blocked)
    getRedirectUser().catch(() => null);
    let active = true;

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      const isGoogleProvider = Boolean(
        fbUser?.providerData?.some((p) => p.providerId === 'google.com')
      );
      if (fbUser && (fbUser.emailVerified || isGoogleProvider)) {
        setFirebaseUser(fbUser);
        try {
          const idToken = await fbUser.getIdToken();
          if (!active) return;
          setFirebaseToken(idToken);

          // When AuthGate popup login is running, let AuthGate handle /api/auth/google to avoid duplicate OTP calls
          if (googlePopupBusyRef.current) {
            const [favIds, history] = await Promise.all([
              loadFavoriteToolIds(fbUser.uid).catch(() => []),
              loadUserLogs(fbUser.uid).catch(() => []),
            ]);
            if (!active) return;
            setFavorites(favIds);
            setLogs(history);
            if (active) setAuthReady(true);
            return;
          }

          const googleResp = await fetch('/api/auth/google', {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
              'Content-Type': 'application/json',
              'X-Requested-With': 'GalaxyHub',
            },
            body: JSON.stringify({ idToken }),
          });
          const googleData = await googleResp.json().catch(() => null);

          if (!active) return;

          // New Google account: MUST verify 6-digit email OTP in AuthGate before entering dashboard!
          if (googleData?.requiresOtp) {
            clearLocalSession();
            setOtpToken('');
            setSessionUser(null);
            setPendingGoogleAuth({
              idToken,
              email: String(googleData.email || fbUser.email || ''),
              name: String(googleData.name || fbUser.displayName || 'Developer'),
              otpToken: String(googleData.otpToken || ''),
              cooldownSeconds: Number(googleData.cooldownSeconds || 60),
              message:
                typeof googleData.message === 'string'
                  ? googleData.message
                  : undefined,
              errorMessage:
                googleResp.status >= 400 && typeof googleData.error === 'string'
                  ? googleData.error
                  : undefined,
            });
            setAuthReady(true);
            return;
          }

          if (!googleResp.ok || !googleData?.ok || !googleData?.user || !googleData?.token) {
            // Only clear local session on genuine auth rejection (401/403), keep intact on 503/5xx transient DB errors
            if (googleResp.status === 401 || googleResp.status === 403) {
              clearChannelOpenedState(fbUser.email);
              clearLocalSession();
              limitVersionRef.current = 0;
              setOtpToken('');
              setSessionUser(null);
            } else {
              const cached = readStoredUser();
              if (cached && readStoredToken() && cached.email.toLowerCase() === (fbUser.email || '').toLowerCase()) {
                setSessionUser(cached);
                setOtpToken(readStoredToken());
              } else {
                setSessionUser(null);
              }
            }
            setAuthReady(true);
            return;
          }

          setPendingGoogleAuth(null);
          const serverToken = String(googleData.token);
          const serverUser = googleData.user as AuthSessionUser;

          const serverKey = serverUser?.apiKey || `glx_${fbUser.uid.slice(0, 18)}`;
          const serverNexaKey = serverUser?.nexaApiKey || '';
          const serverChannelJoined = Boolean(serverUser?.channelJoined);
          const serverRequests = Number(serverUser?.totalRequests || 0);
          const serverIsAdmin = Boolean(serverUser?.isAdmin);
          const serverRole: 'admin' | 'user' = serverUser?.role === 'admin' ? 'admin' : 'user';
          const srvLimitVersion = Number(serverUser?.limitVersion ?? 0);

          // Non-blocking Firestore profile sync: failures must never break Google login or downgrade Admin
          let profile: Awaited<ReturnType<typeof ensureUserProfile>> | null = null;
          try {
            profile = await ensureUserProfile(fbUser, serverKey);
          } catch (fsErr) {
            console.warn('Firestore profile sync skipped:', fsErr);
          }
          if (!active) return;

          const effectiveNexaKey = profile?.nexaApiKey || serverNexaKey || '';
          const effectiveChannelJoined = Boolean(
            profile?.channelJoined || serverChannelJoined
          );

          if (srvLimitVersion > limitVersionRef.current) {
            limitVersionRef.current = srvLimitVersion;
          }

          const nextUser: AuthSessionUser = {
            id: serverUser?.id || fbUser.uid,
            email: serverUser?.email || profile?.email || fbUser.email || '',
            name: serverUser?.name || profile?.displayName || fbUser.displayName || 'Developer',
            provider: 'google',
            emailVerified: true,
            apiKey: serverKey.startsWith('glx_') ? serverKey : profile?.apiKey || serverKey,
            nexaApiKey: effectiveNexaKey,
            channelJoined: effectiveChannelJoined,
            totalRequests: Math.max(profile?.totalRequests || 0, serverRequests),
            limitBalance: serverIsAdmin ? 999999 : Math.max(0, Number(serverUser?.limitBalance ?? 0)),
            totalLimitUsed: Math.max(0, Number(serverUser?.totalLimitUsed ?? 0)),
            limitVersion: srvLimitVersion,
            role: serverRole,
            isAdmin: serverIsAdmin,
          };

          if (serverToken) setOtpToken(serverToken);
          setSessionUser(nextUser);
          persistSessionLocally(serverToken || readStoredToken(), nextUser);

          const [favIds, history] = await Promise.all([
            loadFavoriteToolIds(fbUser.uid),
            loadUserLogs(fbUser.uid),
          ]);
          if (!active) return;
          setFavorites(favIds);
          setLogs(history);
        } catch (err) {
          console.error('Auth sync error:', err);
          if (!active) return;
          const cached = readStoredUser();
          if (cached && readStoredToken() && cached.email.toLowerCase() === (fbUser.email || '').toLowerCase()) {
            setSessionUser(cached);
          } else {
            setSessionUser(null);
          }
        }
        if (active) setAuthReady(true);
        return;
      }

      setFirebaseUser(null);
      setFirebaseToken('');

      // Check persisted email-OTP/Admin/Google session token and ALWAYS re-sync live limit & API key from server
      const storedToken = readStoredToken();
      const storedUser = readStoredUser();

      try {
        const headers: Record<string, string> = { 'X-Requested-With': 'GalaxyHub' };
        if (storedToken) {
          headers.Authorization = `Bearer ${storedToken}`;
        }
        const resp = await fetch('/api/auth/me', {
          cache: 'no-store',
          credentials: 'same-origin',
          headers,
        });
        if (resp.ok) {
          const data = await resp.json();
          if (active && data?.user) {
            const srvVersion = Number(data.user.limitVersion ?? 0);
            if (srvVersion > limitVersionRef.current) {
              limitVersionRef.current = srvVersion;
            }
            const hydrated: AuthSessionUser = {
              ...data.user,
              nexaApiKey: data.user.nexaApiKey || '',
              channelJoined: Boolean(data.user.channelJoined),
              limitBalance: data.user.isAdmin ? 999999 : Math.max(0, Number(data.user.limitBalance ?? 0)),
              totalLimitUsed: Math.max(0, Number(data.user.totalLimitUsed ?? 0)),
              limitVersion: srvVersion,
              isAdmin: Boolean(data.user.isAdmin),
              role: data.user.role === 'admin' ? 'admin' : 'user',
            };
            setSessionUser(hydrated);
            persistSessionLocally(storedToken, hydrated);
            if (storedToken) setOtpToken(storedToken);
            setAuthReady(true);
            return;
          }
        }
        if (resp.status === 401) {
          if (active) {
            clearChannelOpenedState(storedUser?.email);
            clearLocalSession();
            limitVersionRef.current = 0;
            setOtpToken('');
            setSessionUser(null);
            setFavorites([]);
            setLogs([]);
            setAuthReady(true);
          }
          return;
        }
      } catch {
        // Keep cached user intact during offline/Desktop-mode transient reload
        if (active && storedUser) {
          setSessionUser(storedUser);
          if (storedToken) setOtpToken(storedToken);
          setAuthReady(true);
          return;
        }
      }

      // Fallback only if server returned non-401 transient error while stored session exists
      if (active) {
        if (storedToken && storedUser) {
          setSessionUser(storedUser);
          setOtpToken(storedToken);
        } else {
          setSessionUser(null);
          setFavorites([]);
          setLogs([]);
        }
        setAuthReady(true);
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const authHeader = useMemo(() => {
    if (otpToken) return `Bearer ${otpToken}`;
    if (firebaseToken) return `Bearer ${firebaseToken}`;
    const stored = readStoredToken();
    return stored ? `Bearer ${stored}` : '';
  }, [otpToken, firebaseToken]);

  // Fetch real-time Admin upstream limit (never Unlimited) strictly for Admin accounts
  const fetchAdminLimit = useCallback(async () => {
    if (!sessionUserRef.current?.isAdmin) {
      setAdminLimit(null);
      return;
    }
    try {
      const headers: Record<string, string> = { 'X-Requested-With': 'GalaxyHub' };
      const tok = otpToken || firebaseToken || readStoredToken();
      if (tok) headers.Authorization = `Bearer ${tok}`;
      const resp = await fetch('/api/admin/nexa-limit', {
        credentials: 'same-origin',
        headers,
      });
      if (!resp.ok) return;
      const data = await resp.json();
      const nextTotal = Number(data.total);
      const nextUsed = Number(data.used ?? 0);
      const nextRem = Number(data.remaining);
      if (data?.ok && typeof data.remaining === 'number' && typeof data.total === 'number') {
        setAdminLimit((prev) =>
          prev && prev.total === nextTotal && prev.used === nextUsed && prev.remaining === nextRem
            ? prev
            : {
                total: nextTotal,
                used: nextUsed,
                remaining: nextRem,
              }
        );
      }
    } catch {
      // Ignore transient error
    }
  }, [otpToken, firebaseToken]);

  useEffect(() => {
    if (!sessionUser?.isAdmin) {
      setAdminLimit(null);
      return;
    }
    fetchAdminLimit();
  }, [sessionUser?.isAdmin, fetchAdminLimit]);

  // Real-time notification & unread chat poller + native browser notification alert
  const fetchNotifications = useCallback(async () => {
    if (!sessionUserRef.current) return;
    try {
      const headers: Record<string, string> = { 'X-Requested-With': 'GalaxyHub' };
      const tok = otpToken || firebaseToken || readStoredToken();
      if (tok) headers.Authorization = `Bearer ${tok}`;
      const resp = await fetch('/api/notifications', {
        credentials: 'same-origin',
        headers,
      });
      if (!resp.ok) return;
      const data = await resp.json();
      const list = (Array.isArray(data.notifications) ? data.notifications : []) as AppNotificationItem[];
      setNotifications(list);
      const nextUnreadNotif = Number(data.unreadCount || 0);
      const nextUnreadChat = Number(data.unreadChatCount || 0);
      setUnreadNotifCount((prev) => (prev === nextUnreadNotif ? prev : nextUnreadNotif));
      setUnreadChatCount((prev) => (prev === nextUnreadChat ? prev : nextUnreadChat));

      // Trigger native browser notification for newly arrived unread items
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        if (notifBootstrappedRef.current) {
          for (const n of list) {
            if (!n.read && !seenNotifIdsRef.current.has(n.id)) {
              try {
                new Notification(n.title, {
                  body: n.body,
                  icon: ASSETS.developerAvatar,
                });
              } catch {
                // Ignore browser notification errors in sandboxed iframes
              }
            }
          }
        }
        list.forEach((n) => seenNotifIdsRef.current.add(n.id));
        notifBootstrappedRef.current = true;
      } else {
        list.forEach((n) => seenNotifIdsRef.current.add(n.id));
        notifBootstrappedRef.current = true;
      }
    } catch {
      // Ignore transient poll errors
    }
  }, [otpToken, firebaseToken]);

  useEffect(() => {
    if (!sessionEmailKey) {
      setNotifications([]);
      setUnreadNotifCount(0);
      setUnreadChatCount(0);
      seenNotifIdsRef.current = new Set();
      notifBootstrappedRef.current = false;
      return;
    }
    fetchNotifications();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchNotifications();
      }
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [sessionEmailKey, fetchNotifications]);

  const handleMarkNotificationRead = useCallback(
    async (id?: string, all?: boolean) => {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'GalaxyHub',
      };
      if (authHeader) headers.Authorization = authHeader;
      await fetch('/api/notifications/read', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({ id, all }),
      }).catch(() => {});
      fetchNotifications();
    },
    [authHeader, fetchNotifications]
  );

  const handleDeleteNotification = useCallback(
    async (id: string) => {
      const headers: Record<string, string> = { 'X-Requested-With': 'GalaxyHub' };
      if (authHeader) headers.Authorization = authHeader;
      await fetch(`/api/admin/notifications/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
        headers,
      }).catch(() => {});
      fetchNotifications();
    },
    [authHeader, fetchNotifications]
  );

  const handleClearAllNotifications = useCallback(async () => {
    const headers: Record<string, string> = { 'X-Requested-With': 'GalaxyHub' };
    if (authHeader) headers.Authorization = authHeader;
    await fetch('/api/admin/notifications', {
      method: 'DELETE',
      credentials: 'same-origin',
      headers,
    }).catch(() => {});
    fetchNotifications();
  }, [authHeader, fetchNotifications]);

  const handleToggleAdminOnline = useCallback(
    async (nextOnline: boolean) => {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'GalaxyHub',
      };
      if (authHeader) headers.Authorization = authHeader;
      const resp = await fetch('/api/admin/live-status', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({
          adminOnline24h: nextOnline,
          aiAutoReplyEnabled: !nextOnline,
        }),
      });
      if (resp.ok) {
        const data = await resp.json().catch(() => ({}));
        if (typeof data.adminOnline24h === 'boolean') {
          const next = data.adminOnline24h;
          setAdminOnline24h((prev) => (prev === next ? prev : next));
          setAiAutoReplyEnabled((prev) => (prev === !next ? prev : !next));
        }
      }
    },
    [authHeader]
  );

  const handleOpenChatWithUser = useCallback((email: string) => {
    setChatTargetEmail(email);
    setChatOpen(true);
  }, []);

  const handleLiveStatusChanged = useCallback(
    ({ adminOnline24h: nextOn }: { adminOnline24h: boolean; aiAutoReplyEnabled: boolean }) => {
      setAdminOnline24h((prev) => (prev === nextOn ? prev : nextOn));
      setAiAutoReplyEnabled((prev) => (prev === !nextOn ? prev : !nextOn));
    },
    []
  );

  const handleAdminLimitChanged = useCallback(
    (nextLimit: { total: number; used: number; remaining: number }) => {
      setAdminLimit((prev) =>
        prev &&
        prev.total === nextLimit.total &&
        prev.used === nextLimit.used &&
        prev.remaining === nextLimit.remaining
          ? prev
          : nextLimit
      );
    },
    []
  );

  const handleChatRead = useCallback(() => {
    setUnreadChatCount((prev) => (prev === 0 ? prev : 0));
  }, []);

  const handleGlobalKeyStatusChanged = useCallback((ready: boolean) => {
    setGlobalKeyReady((prev) => (prev === ready ? prev : ready));
  }, []);

  const handleEmailAuthenticated = useCallback((token: string, user: AuthSessionUser) => {
    const normalized: AuthSessionUser = {
      ...user,
      nexaApiKey: user.nexaApiKey || '',
      channelJoined: Boolean(user.channelJoined),
      limitBalance: user.isAdmin ? 999999 : Math.max(0, Number(user.limitBalance ?? 0)),
      totalLimitUsed: Math.max(0, Number(user.totalLimitUsed ?? 0)),
      limitVersion: Number(user.limitVersion ?? 0),
      isAdmin: Boolean(user.isAdmin),
      role: user.role === 'admin' ? 'admin' : 'user',
    };
    limitVersionRef.current = Number(normalized.limitVersion ?? 0);
    setPendingGoogleAuth(null);
    clearChannelGateSession();
    setChannelGateConfirmed(false);
    setOtpToken(token);
    setSessionUser(normalized);
    persistSessionLocally(token, normalized);
    setView(normalized.isAdmin ? 'admin' : 'overview');
  }, []);

  const handleGooglePopupBusyChange = useCallback((busy: boolean) => {
    googlePopupBusyRef.current = busy;
  }, []);

  const handleCancelPendingGoogle = useCallback(() => {
    setPendingGoogleAuth(null);
    setFirebaseUser(null);
    setFirebaseToken('');
    signOutFirebase().catch(() => {});
  }, []);

  // Logout ONLY clears session cookie & local UI state — account data is NEVER deleted!
  const handleSignOut = async () => {
    setDotsMenuOpen(false);
    setDeleteModalOpen(false);
    setChatOpen(false);
    clearChannelOpenedState(sessionUser?.email);
    clearLocalSession();
    limitVersionRef.current = 0;
    setChannelGateConfirmed(false);
    setOtpToken('');
    setSessionUser(null);
    setFavorites([]);
    setLogs([]);
    setActiveTool(null);
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'GalaxyHub' },
    }).catch(() => {});
    if (firebaseUser) {
      await signOutFirebase().catch(() => {});
    }
  };

  // Confirm WhatsApp Channel join (persisted in both server store/Firestore and active login session)
  const handleConfirmChannelJoined = async () => {
    if (!sessionUser) return;

    const maxAttempts = 3;
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'GalaxyHub',
      };
      const liveToken = otpToken || firebaseToken || readStoredToken();
      if (liveToken) {
        headers.Authorization = `Bearer ${liveToken}`;
      } else if (authHeader) {
        headers.Authorization = authHeader;
      }

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 12000);

      try {
        const resp = await fetch('/api/auth/channel-joined', {
          method: 'POST',
          credentials: 'same-origin',
          cache: 'no-store',
          headers,
          body: JSON.stringify({ joined: true }),
          signal: controller.signal,
        });
        window.clearTimeout(timeoutId);

        if (resp.ok) {
          lastError = null;
          break;
        }

        const data = (await resp.json().catch(() => ({}))) as { error?: string };
        const isTransient = resp.status >= 500 || resp.status === 429;
        lastError = new Error(
          data.error ||
            (isTransient
              ? 'Server sedang sibuk. Silakan ketuk "Masuk Sekarang" lagi sebentar.'
              : 'Gagal menyimpan konfirmasi saluran.')
        );
        if (!isTransient || attempt === maxAttempts - 1) {
          throw lastError;
        }
      } catch (err) {
        window.clearTimeout(timeoutId);
        const msg = err instanceof Error ? err.message : '';
        const isTimeout = err instanceof DOMException && err.name === 'AbortError';
        const isNetwork =
          err instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(msg);

        if (isTimeout) {
          lastError = new Error(
            'Koneksi ke server terlalu lambat. Periksa sinyal internet lalu ketuk "Masuk Sekarang" lagi.'
          );
        } else if (isNetwork) {
          lastError = new Error(
            'Koneksi terputus saat menghubungi server. Pastikan internet aktif lalu ketuk "Masuk Sekarang" lagi.'
          );
        } else {
          lastError = err instanceof Error ? err : new Error('Gagal menyimpan konfirmasi saluran.');
          // Non-network server error already thrown above
          throw lastError;
        }

        if (attempt === maxAttempts - 1) {
          throw lastError;
        }
      }

      // Brief backoff so mobile browsers waking up from WhatsApp can re-establish their socket
      await new Promise((resolve) => window.setTimeout(resolve, 600 * (attempt + 1)));
    }

    if (lastError) {
      throw lastError;
    }

    if (firebaseUser) {
      await saveUserChannelJoined(firebaseUser.uid, true).catch(() => {});
    }
    clearChannelOpenedState(sessionUser.email);
    markChannelGatePassedForSession(sessionUser.email);
    setChannelGateConfirmed(true);
    setSessionUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, channelJoined: true };
      persistSessionLocally(otpToken || readStoredToken(), updated);
      return updated;
    });
  };

  const handleRegenerateKey = async () => {
    if (!sessionUser) return;
    const headers: Record<string, string> = { 'X-Requested-With': 'GalaxyHub' };
    if (authHeader) headers.Authorization = authHeader;
    const resp = await fetch('/api/auth/regenerate-key', {
      method: 'POST',
      credentials: 'same-origin',
      headers,
    });
    const data = await resp.json();
    if (resp.ok && data?.user?.apiKey) {
      setSessionUser((prev) => {
        if (!prev) return prev;
        const next = { ...prev, apiKey: data.user.apiKey };
        persistSessionLocally(otpToken || readStoredToken(), next);
        return next;
      });
      if (firebaseUser) {
        await saveUserApiKey(firebaseUser.uid, data.user.apiKey).catch(() => {});
      }
    } else {
      throw new Error(data?.error || 'Gagal merotasi API key.');
    }
  };

  // Permanent account deletion down to the root
  const handleConfirmDeleteAccount = async () => {
    if (!sessionUser) return;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'GalaxyHub',
    };
    if (authHeader) headers.Authorization = authHeader;

    const resp = await fetch('/api/auth/account', {
      method: 'DELETE',
      credentials: 'same-origin',
      headers,
      body: JSON.stringify({ confirm: 'HAPUS' }),
    });
    if (!resp.ok) {
      const data = await resp.json().catch(() => ({}));
      throw new Error(data.error || 'Gagal menghapus akun di server.');
    }

    if (firebaseUser) {
      await deleteUserAccountPermanently(firebaseUser);
    }

    clearChannelOpenedState(sessionUser.email);
    clearLocalSession();
    limitVersionRef.current = 0;
    setDeleteModalOpen(false);
    setDotsMenuOpen(false);
    setChatOpen(false);
    setOtpToken('');
    setSessionUser(null);
    setFavorites([]);
    setLogs([]);
    setActiveTool(null);
  };

  const handleToggleFavorite = async (toolId: string) => {
    const exists = favorites.includes(toolId);
    const next = exists ? favorites.filter((id) => id !== toolId) : [...favorites, toolId];
    setFavorites(next);
    if (firebaseUser) {
      try {
        await setFavoriteTool(firebaseUser.uid, toolId, !exists);
      } catch (err) {
        console.warn('Favorite sync failed:', err);
      }
    }
  };

  const handleLogUsage = useCallback(
    async (entry: {
      toolId: string;
      toolName: string;
      category: string;
      status: 'ok' | 'error';
      latencyMs: number;
    }) => {
      const localRecord: ToolLogRecord = {
        id: `local_${Date.now()}`,
        ...entry,
        createdAtMs: Date.now(),
      };
      setLogs((prev) => [localRecord, ...prev].slice(0, 25));
      setSessionUser((prev) => (prev ? { ...prev, totalRequests: prev.totalRequests + 1 } : prev));
      if (firebaseUser) {
        await recordToolUsage(firebaseUser.uid, entry);
      }
    },
    [firebaseUser]
  );

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return toolsCatalog.filter((tool) => {
      const catMatch = category === 'all' || tool.category === category;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.folder.toLowerCase().includes(q) ||
        tool.upstreamPath.toLowerCase().includes(q)
      );
    });
  }, [toolsCatalog, category, searchQuery]);

  const savedTools = useMemo(
    () => toolsCatalog.filter((t) => favorites.includes(t.id)),
    [toolsCatalog, favorites]
  );

  const featuredTools = useMemo(() => toolsCatalog.slice(0, 9), [toolsCatalog]);

  const firstName = sessionUser?.name.split(' ')[0] || 'User';
  const isAdmin = Boolean(sessionUser?.isAdmin);
  const channelGateOpen = sessionUser ? !sessionUser.channelJoined || !channelGateConfirmed : false;
  const navItems: Array<{ id: AppView; label: string }> = isAdmin
    ? [...BASE_NAV_ITEMS, { id: 'admin', label: 'Admin' }]
    : BASE_NAV_ITEMS;

  // Step-back handler shared by top-left Kembali button and Android/mobile HP Back button
  const appBackStateRef = useRef({
    authenticated: Boolean(sessionUser),
    channelGateOpen,
    deleteModalOpen,
    hasActiveTool: Boolean(activeTool),
    chatOpen,
    mobileMenuOpen,
    dotsMenuOpen,
    view,
  });
  appBackStateRef.current = {
    authenticated: Boolean(sessionUser),
    channelGateOpen,
    deleteModalOpen,
    hasActiveTool: Boolean(activeTool),
    chatOpen,
    mobileMenuOpen,
    dotsMenuOpen,
    view,
  };

  const handleAppBack = useCallback(() => {
    const s = appBackStateRef.current;
    if (!s.authenticated) return;
    if (s.channelGateOpen) return;
    if (s.deleteModalOpen) {
      setDeleteModalOpen(false);
      return;
    }
    if (s.hasActiveTool) {
      setActiveTool(null);
      return;
    }
    if (s.chatOpen) {
      setChatOpen(false);
      return;
    }
    if (s.mobileMenuOpen) {
      setMobileMenuOpen(false);
      return;
    }
    if (s.dotsMenuOpen) {
      setDotsMenuOpen(false);
      return;
    }
    if (s.view !== 'overview') {
      setView('overview');
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  // Push history layer whenever user navigates into sub-view or opens a modal/drawer (so HP Back steps back instead of exiting)
  const prevHistoryLayerRef = useRef<{
    authenticated: boolean;
    view: AppView;
    hasActiveTool: boolean;
    chatOpen: boolean;
    deleteModalOpen: boolean;
  }>({
    authenticated: false,
    view: 'overview',
    hasActiveTool: false,
    chatOpen: false,
    deleteModalOpen: false,
  });

  useEffect(() => {
    const curAuth = Boolean(sessionUser);
    const prev = prevHistoryLayerRef.current;
    const hasTool = Boolean(activeTool);

    if (curAuth && !prev.authenticated) {
      window.history.pushState({ ghAppGuard: true }, '');
    } else if (curAuth) {
      const enteredSubView = view !== 'overview' && prev.view === 'overview';
      const switchedSubView = view !== 'overview' && prev.view !== 'overview' && view !== prev.view;
      const openedTool = hasTool && !prev.hasActiveTool;
      const openedChat = chatOpen && !prev.chatOpen;
      const openedDelete = deleteModalOpen && !prev.deleteModalOpen;
      if (enteredSubView || switchedSubView || openedTool || openedChat || openedDelete) {
        window.history.pushState({ ghAppLayer: true, view }, '');
      }
    }

    prevHistoryLayerRef.current = {
      authenticated: curAuth,
      view,
      hasActiveTool: hasTool,
      chatOpen,
      deleteModalOpen,
    };
  }, [sessionUser, view, activeTool, chatOpen, deleteModalOpen]);

  // Intercept mobile hardware Back button while authenticated so it NEVER exits the web abruptly
  useEffect(() => {
    if (!sessionEmailKey) return;
    const onPopState = () => {
      const s = appBackStateRef.current;
      if (!s.authenticated) return;
      if (s.channelGateOpen) {
        window.history.pushState({ ghAppGuard: true }, '');
        return;
      }
      const hasOpenLayer =
        s.deleteModalOpen ||
        s.hasActiveTool ||
        s.chatOpen ||
        s.mobileMenuOpen ||
        s.dotsMenuOpen ||
        s.view !== 'overview';
      if (hasOpenLayer) {
        handleAppBack();
      } else {
        window.history.pushState({ ghAppGuard: true }, '');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [sessionEmailKey, handleAppBack]);

  return (
    <>
      {splashMounted && (
        <BrandSplash ready={authReady} onFinished={handleSplashFinished} />
      )}
      {!authReady ? (
        <div className="min-h-screen bg-[#070707]" />
      ) : !sessionUser ? (
        <div className="relative min-h-screen">
          <VideoBackground />
          <AuthGate
            onEmailAuthenticated={handleEmailAuthenticated}
            pendingGoogleAuth={pendingGoogleAuth}
            onGooglePopupBusyChange={handleGooglePopupBusyChange}
            onCancelPendingGoogle={handleCancelPendingGoogle}
          />
        </div>
      ) : (
        <div className="relative min-h-screen flex flex-col">
          <VideoBackground />

      {/* Mandatory Blocking Popup on EVERY user AND admin sign-up or login until confirmed */}
      {channelGateOpen && (
        <ChannelJoinGate
          userName={sessionUser.name}
          userEmail={sessionUser.email}
          onConfirmJoined={handleConfirmChannelJoined}
          onSignOut={handleSignOut}
        />
      )}

      {/* Top Sticky Chrome: Pinned User & Online Status Bar AT THE VERY TOP + Main Navbar */}
      <header className="sticky top-0 z-30 border-b-[3px] border-[#0A0A0A] bg-[#FAF8F3]">
        {/* Scroll-linked Crimson Manga Reading Progress Bar */}
        <motion.div
          aria-hidden="true"
          style={{ scaleX: scrollBarScale }}
          className="h-[3px] w-full bg-[#D61F26] origin-left will-change-transform"
        />
        {/* VERY TOP BAR: Live Registered Online Users + Dedicated Non-Colliding Limit Strip + Active User */}
        <div className="bg-[#0A0A0A] text-[#FAF8F3] border-b border-white/15">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5 sm:py-0 sm:h-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-4">
            {/* Row 1 (Mobile) / Left (Desktop): Online Users + Mobile User Trigger */}
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div
                className="inline-flex items-center gap-2 font-mono text-[11px] font-bold min-w-0"
                title={
                  presence && typeof presence.userCount === 'number' && typeof presence.adminCount === 'number'
                    ? `${presence.userCount} User + ${presence.adminCount} Admin = ${presence.onlineCount} Online (Akurat dari server)`
                    : 'Total User & Admin Online (berkurang hanya jika akun dihapus permanen)'
                }
              >
                <span className="w-2 h-2 rounded-full bg-[#19C37D] animate-pulse shrink-0" />
                <Users className="w-3.5 h-3.5 text-[#19C37D] shrink-0" />
                <span className="tabular-nums text-white whitespace-nowrap">
                  {presence ? `${presence.onlineCount} Online` : 'Menghubungkan...'}
                </span>
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => setDotsMenuOpen((o) => !o)}
                className="sm:hidden manga-tap inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#FAF8F3] hover:text-[#FF6B6B] transition-colors min-w-0 cursor-pointer shrink-0"
                title={`${sessionUser.name} (${sessionUser.email})`}
              >
                <span className="w-5 h-5 bg-[#D61F26] text-white text-[10px] font-bold flex items-center justify-center border border-white/40 shrink-0 uppercase">
                  {(sessionUser.name.trim()[0] || 'U').toUpperCase()}
                </span>
                <span className="truncate max-w-[110px]">{sessionUser.name}</span>
              </motion.button>
            </div>

            {/* Row 2 (Mobile) / Right (Desktop): Dedicated Limit Badge + Desktop User Trigger */}
            <div className="flex items-center justify-between sm:justify-end gap-3 border-t border-white/15 pt-1.5 sm:border-t-0 sm:pt-0 shrink-0">
              <span className="sm:hidden font-mono text-[10px] font-bold tracking-wider uppercase text-[#DCDAD2]">
                {isAdmin ? 'Limit Server' : 'Kuota Limit'}
              </span>

              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.94 }}
                onClick={() => setView(isAdmin ? 'admin' : 'topup')}
                className="manga-tap inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-[#D61F26] text-white border border-white/40 font-mono text-[10px] sm:text-[11px] font-bold hover:bg-[#B8191F] transition-colors cursor-pointer whitespace-nowrap tabular-nums shrink-0"
                title={isAdmin ? 'Sisa Limit Server Real-Time (klik buka Admin)' : 'Klik untuk TopUp Limit'}
              >
                <Coins className="w-3 h-3 shrink-0" />
                <span>
                  {isAdmin
                    ? `${adminLimit ? adminLimit.remaining.toLocaleString('id-ID') : '—'} LIMIT`
                    : `${Math.max(0, Number(sessionUser.limitBalance ?? 0)).toLocaleString('id-ID')} LIMIT`}
                </span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => setDotsMenuOpen((o) => !o)}
                className="hidden sm:inline-flex manga-tap items-center gap-1.5 font-mono text-[11px] font-bold text-[#FAF8F3] hover:text-[#FF6B6B] transition-colors min-w-0 cursor-pointer"
                title={`${sessionUser.name} (${sessionUser.email})`}
              >
                <span className="w-5 h-5 bg-[#D61F26] text-white text-[10px] font-bold flex items-center justify-center border border-white/40 shrink-0 uppercase">
                  {(sessionUser.name.trim()[0] || 'U').toUpperCase()}
                </span>
                <span className="truncate max-w-[180px]">{sessionUser.name}</span>
              </motion.button>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4">
          <motion.button
            type="button"
            whileHover={{ rotate: -1.5, scale: 1.03 }}
            whileTap={{ scale: 0.94, rotate: 0 }}
            onClick={() => setView('overview')}
            className="font-display text-lg sm:text-xl tracking-tight bg-[#0A0A0A] text-[#FAF8F3] border-2 border-[#0A0A0A] shadow-[3px_3px_0px_#D61F26] px-3 py-0.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            GALAXYHUB
          </motion.button>

          <nav className="hidden md:flex items-center gap-6" aria-label="Navigasi utama">
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.93 }}
                  onClick={() => setView(item.id)}
                  className={`relative py-1 text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'text-[#0A0A0A]'
                      : item.id === 'admin'
                      ? 'text-[#D61F26] hover:text-[#0A0A0A]'
                      : 'text-[#52504A] hover:text-[#0A0A0A]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <motion.span
                      layoutId="mangaNavUnderline"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute left-0 right-0 -bottom-1 h-[3px] bg-[#D61F26]"
                    />
                  )}
                </motion.button>
              );
            })}
          </nav>

          {/* Right zone: Notification Bell + 3-dot menu (⋮) + mobile nav button */}
          <div className="flex items-center gap-2 shrink-0">
            <NotificationBell
              notifications={notifications}
              unreadCount={unreadNotifCount}
              onMarkRead={handleMarkNotificationRead}
              onDeleteNotification={isAdmin ? handleDeleteNotification : undefined}
              onClearAllNotifications={isAdmin ? handleClearAllNotifications : undefined}
              onOpenChat={() => setChatOpen(true)}
              onOpenAdmin={() => setView('admin')}
              isAdmin={isAdmin}
            />

            <div ref={dotsMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setDotsMenuOpen((o) => !o)}
                aria-label="Menu Akun"
                title="Pengaturan Akun"
                className="manga-btn-paper p-2 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <MoreVertical className="w-4 h-4 text-[#0A0A0A]" />
              </button>

              <AnimatePresence>
                {dotsMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 mt-2 w-72 bg-[#FFFFFF] border-[3px] border-[#0A0A0A] shadow-[6px_6px_0px_#0A0A0A] z-50 overflow-hidden"
                  >
                    <div className="px-4 py-3 bg-[#0A0A0A] text-[#FAF8F3] border-b-2 border-[#0A0A0A]">
                      <div className="font-display text-sm truncate flex items-center gap-1.5">
                        <span>{sessionUser.name}</span>
                        {isAdmin && (
                          <span className="px-1.5 py-0.5 bg-[#D61F26] text-white font-mono text-[9px]">
                            OWNER
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-[#DCDAD2] truncate">
                        {sessionUser.email}
                      </div>
                    </div>

                    <div className="p-2 space-y-1">
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setDotsMenuOpen(false);
                            setView('admin');
                          }}
                          className="w-full text-left px-3 py-2.5 text-xs font-bold text-[#0A0A0A] hover:bg-[#FAF8F3] border-2 border-transparent hover:border-[#0A0A0A] flex items-center gap-2.5 cursor-pointer"
                        >
                          <ShieldCheck className="w-4 h-4 text-[#D61F26] shrink-0" />
                          <div>
                            <div>Admin Panel</div>
                            <div className="font-mono text-[10px] text-[#52504A] font-normal">
                              Kelola user &amp; notifikasi
                            </div>
                          </div>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setDotsMenuOpen(false);
                          setChatOpen(true);
                        }}
                        className="w-full text-left px-3 py-2.5 text-xs font-bold text-[#0A0A0A] hover:bg-[#FAF8F3] border-2 border-transparent hover:border-[#0A0A0A] flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5">
                          <MessageSquare className="w-4 h-4 text-[#1D9BF0] shrink-0" />
                          <span>{isAdmin ? 'Live Chat Inbox User' : 'Live Chat Admin'}</span>
                        </div>
                        {unreadChatCount > 0 && (
                          <span className="px-1.5 py-0.5 bg-[#D61F26] text-white font-mono text-[10px] font-bold">
                            {unreadChatCount}
                          </span>
                        )}
                      </button>

                      <a
                        href={DEVELOPER.whatsappChannel}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setDotsMenuOpen(false)}
                        className="w-full text-left px-3 py-2.5 text-xs font-bold text-[#0A0A0A] hover:bg-[#FAF8F3] border-2 border-transparent hover:border-[#0A0A0A] flex items-center gap-2.5"
                      >
                        <ExternalLink className="w-4 h-4 text-[#0F7B53] shrink-0" />
                        <span>Saluran WhatsApp Resmi</span>
                      </a>

                      <PWAInstallButton
                        variant="menu-item"
                        onAfterAction={() => setDotsMenuOpen(false)}
                      />

                      <div className="border-t-2 border-[#0A0A0A]/15 my-1" />

                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="w-full text-left px-3 py-2.5 text-xs font-bold text-[#0A0A0A] hover:bg-[#F2EFE8] flex items-center gap-2.5 cursor-pointer"
                      >
                        <LogOut className="w-4 h-4 shrink-0" />
                        <span>Keluar ({firstName}) — Data Aman</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDotsMenuOpen(false);
                          setDeleteModalOpen(true);
                        }}
                        className="w-full text-left px-3 py-2.5 text-xs font-bold text-[#D61F26] hover:bg-[#D61F26] hover:text-white flex items-center gap-2.5 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-4 h-4 shrink-0" />
                        <span>Hapus Akun Permanen</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label="Menu navigasi"
              className="md:hidden manga-btn-paper p-2 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.14 }}
              className="md:hidden border-t-2 border-[#0A0A0A] px-4 py-3 space-y-1.5 bg-[#FAF8F3]"
            >
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setView(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full text-left px-3.5 py-2.5 text-sm font-bold border-2 cursor-pointer ${
                    view === item.id
                      ? 'bg-[#0A0A0A] text-[#FAF8F3] border-[#0A0A0A]'
                      : item.id === 'admin'
                      ? 'text-[#D61F26] border-transparent hover:border-[#0A0A0A]'
                      : 'text-[#0A0A0A] border-transparent hover:border-[#0A0A0A]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Main Content Container */}
      <main
        className={`flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 ${
          channelGateOpen ? 'pointer-events-none select-none' : ''
        }`}
        aria-hidden={channelGateOpen}
      >
        {view !== 'overview' && (
          <div className="mb-5 flex items-center justify-start">
            <motion.button
              type="button"
              whileHover={{ x: -2 }}
              whileTap={{ scale: 0.94 }}
              onClick={handleAppBack}
              className="manga-btn-paper px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali</span>
            </motion.button>
          </div>
        )}

        <AnimatePresence mode="wait">
          {view === 'overview' && (
            <motion.div
              key="view-overview"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.09 } }}
              transition={{ type: 'spring', stiffness: 440, damping: 34, mass: 0.72 }}
              className="space-y-10"
            >
              <section className="manga-panel screentone-animated p-6 sm:p-11 lg:p-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end relative overflow-hidden">
                {/* Crisp low-opacity radial Manga ink speedlines strictly behind content */}
                <div
                  aria-hidden="true"
                  className="manga-speedlines pointer-events-none absolute -inset-24 z-0"
                />
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 24 }}
                  className="relative z-10 lg:col-span-8 space-y-5 bg-[#FFFFFF] border-[3px] border-[#0A0A0A] p-6 sm:p-8 shadow-[6px_6px_0px_#0A0A0A]"
                >
                  <div className="inline-flex items-center gap-2 flex-wrap">
                    <span className="manga-stamp px-2.5 py-0.5 text-[10px]">VOL. 01</span>
                    <span className="font-mono text-xs font-bold text-[#0A0A0A]">
                      Halo, {sessionUser.name}
                    </span>
                  </div>
                  <h1 className="font-display text-[#0A0A0A] tracking-tight">
                    <span className="block text-[1.75rem] sm:text-[2.7rem] lg:text-[3.05rem] leading-[1.06]">
                      GalaxyHub Tools &amp; API
                    </span>
                    <span className="block mt-2 text-[1.15rem] sm:text-[1.6rem] lg:text-[1.8rem] leading-[1.2] text-[#D61F26] text-balance">
                      Pusat API Cepat Untuk Website &amp; Bot
                    </span>
                  </h1>
                  <p className="text-sm sm:text-base text-[#35332E] leading-relaxed max-w-2xl font-medium">
                    Endpoint API Gratis Yang Siap Pakai Buat Project Website, Bot Wa Dan Lain-lain. Download, AI, Islami, Tools, Canvas Semua Sudah Ada
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setView('tools')}
                      className="manga-btn-ink px-6 py-3 text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <span>Buka {toolsCatalog.length} Tools</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </motion.button>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setView('api')}
                      className="manga-btn-crimson px-6 py-3 text-sm cursor-pointer whitespace-nowrap"
                    >
                      API Docs
                    </motion.button>
                  </div>
                </motion.div>

                <motion.div
                  style={{ y: heroSideParallaxY }}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 24, delay: 0.08 }}
                  whileHover={{ y: -4 }}
                  whileTap={{ scale: 0.98 }}
                  className="relative z-10 lg:col-span-4 flex flex-col gap-3"
                >
                  <div className="manga-panel-ink p-6 space-y-2.5">
                    <div className="font-mono text-[11px] font-bold text-[#FF6B6B]">
                      CH. 01 · STATUS JALUR
                    </div>
                    <div className="font-display text-xl text-[#FAF8F3]">
                      {globalKeyReady ? 'API Key Server Aktif' : 'Publik Siap Pakai'}
                    </div>
                    <p className="text-xs text-[#DCDAD2] leading-relaxed">
                      {globalKeyReady
                        ? '1 API Key server disediakan Admin untuk semua user. Cukup pakai sisa limit Anda tanpa perlu daftar layanan tambahan.'
                        : 'Endpoint publik langsung aktif. Admin dapat menghubungkan API Key server dari Panel Admin.'}
                    </p>
                  </div>
                </motion.div>
              </section>

              {/* Crisp Manga Highlight Strip — Full Text Always Visible (No Clipping) */}
              <div className="bg-[#0A0A0A] text-[#FAF8F3] border-[3px] border-[#0A0A0A] shadow-[4px_4px_0px_#D61F26] px-4 py-3 font-mono text-[11px] sm:text-xs font-bold tracking-wide uppercase flex flex-wrap items-center justify-center gap-x-4 sm:gap-x-6 gap-y-2 text-center">
                {[
                  `${toolsCatalog.length} Endpoint API Aktif`,
                  `${categoriesList.length - 1} Kategori Lengkap`,
                  '1 Jalur API Key Server',
                  'Live Chat & AI 24 Jam',
                  'TopUp Limit Resmi',
                ].map((label, idx) => (
                  <span key={label} className="inline-flex items-center gap-2 whitespace-nowrap">
                    <span className={idx === 0 ? 'text-[#FAF8F3]' : 'text-[#FF6B6B]'}>
                      {idx === 0 ? '★' : '◆'}
                    </span>
                    <span>{label}</span>
                  </span>
                ))}
              </div>

              <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { num: '01', label: 'Endpoint API', value: String(toolsCatalog.length), accent: 'text-[#0A0A0A]' },
                  { num: '02', label: 'Kategori Aktif', value: String(categoriesList.length - 1), accent: 'text-[#D61F26]' },
                  {
                    num: '03',
                    label: isAdmin ? 'Sisa Limit Server' : 'Sisa Limit Anda',
                    value: isAdmin
                      ? adminLimit
                        ? adminLimit.remaining.toLocaleString('id-ID')
                        : '—'
                      : Math.max(0, Number(sessionUser.limitBalance ?? 0)).toLocaleString('id-ID'),
                    accent: 'text-[#0F7B53]',
                  },
                ].map((stat, idx) => (
                  <motion.div
                    key={stat.label}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ type: 'spring', stiffness: 440, damping: 34, delay: idx * 0.03 }}
                    whileHover={{ y: -4, transition: { duration: 0.11 } }}
                    whileTap={{ scale: 0.97 }}
                    className="manga-panel p-5 flex flex-col justify-between gap-2 cursor-default"
                  >
                    <div className="flex items-center justify-between font-mono text-[11px] font-bold text-[#52504A]">
                      <span>{stat.label}</span>
                      <span>{stat.num}</span>
                    </div>
                    <div className={`font-mono text-3xl sm:text-4xl font-bold tabular-nums ${stat.accent}`}>
                      {stat.value}
                    </div>
                  </motion.div>
                ))}
              </section>

              <section className="space-y-5">
                <div className="flex items-end justify-between gap-4 border-b-[3px] border-[#0A0A0A] pb-3">
                  <div>
                    <h2 className="font-display text-2xl sm:text-3xl text-[#0A0A0A]">
                      Endpoint Pilihan
                    </h2>
                    <p className="text-sm text-[#52504A] font-medium mt-0.5">Langsung uji endpoint dari browser Anda.</p>
                  </div>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => setView('tools')}
                    className="manga-btn-ink px-4 py-1.5 text-xs whitespace-nowrap cursor-pointer"
                  >
                    Lihat semua ({toolsCatalog.length})
                  </motion.button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {featuredTools.map((tool, idx) => (
                    <ToolCard
                      key={tool.id}
                      index={idx + 1}
                      tool={tool}
                      isFavorite={favorites.includes(tool.id)}
                      onToggleFavorite={handleToggleFavorite}
                      onOpen={setActiveTool}
                    />
                  ))}
                </div>
              </section>
            </motion.div>
          )}

          {view === 'tools' && (
            <motion.div
              key="view-tools"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="space-y-6"
            >
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b-[3px] border-[#0A0A0A] pb-5">
                <div>
                  <div className="inline-block manga-stamp px-2.5 py-0.5 text-[11px] mb-2">
                    REST API TERPADU
                  </div>
                  <h1 className="font-display text-3xl sm:text-4xl text-[#0A0A0A]">
                    Semua Tools API ({filteredTools.length})
                  </h1>
                </div>

                <div className="relative w-full lg:w-80">
                  <Search className="w-4 h-4 text-[#0A0A0A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari tool atau endpoint..."
                    className="manga-input w-full pl-10 pr-4 py-2.5 text-sm font-medium"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-2">
                {categoriesList.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <motion.button
                      key={cat.id}
                      type="button"
                      whileTap={{ scale: 0.93 }}
                      onClick={() => setCategory(cat.id)}
                      className={`px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                        active ? 'manga-btn-ink' : 'manga-btn-paper'
                      }`}
                    >
                      {cat.shortLabel}
                    </motion.button>
                  );
                })}
              </div>

              {filteredTools.length === 0 ? (
                <div className="manga-panel p-12 text-center space-y-3">
                  <p className="text-sm text-[#52504A] font-medium">Tidak ada endpoint yang cocok dengan pencarian Anda.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setCategory('all');
                    }}
                    className="manga-btn-ink px-5 py-2 text-xs cursor-pointer"
                  >
                    Reset Filter
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredTools.map((tool, idx) => (
                    <ToolCard
                      key={tool.id}
                      index={idx + 1}
                      tool={tool}
                      isFavorite={favorites.includes(tool.id)}
                      onToggleFavorite={handleToggleFavorite}
                      onOpen={setActiveTool}
                    />
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {view === 'api' && (
            <motion.div
              key="view-api"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
            >
              <ApiDocsView
                apiKey={sessionUser.apiKey}
                authHeader={authHeader}
                tools={toolsCatalog}
                isAdmin={isAdmin}
                globalKeyReady={globalKeyReady}
                limitBalance={Number(sessionUser.limitBalance ?? 0)}
                upstreamLimitRemaining={adminLimit?.remaining ?? null}
                upstreamLimitTotal={adminLimit?.total ?? null}
                onRegenerateKey={() => handleRegenerateKey().catch(() => {})}
                onOpenTool={setActiveTool}
                onOpenTopUp={() => setView('topup')}
              />
            </motion.div>
          )}

          {view === 'topup' && (
            <motion.div
              key="view-topup"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
            >
              <TopUpView
                authHeader={authHeader}
                isAdmin={isAdmin}
                limitBalance={Math.max(0, Number(sessionUser.limitBalance ?? 0))}
                totalLimitUsed={Math.max(0, Number(sessionUser.totalLimitUsed ?? 0))}
                upstreamLimitTotal={adminLimit?.total}
                upstreamLimitUsed={adminLimit?.used}
                upstreamLimitRemaining={adminLimit?.remaining}
                onOpenChat={() => setChatOpen(true)}
                onOpenAbout={() => setView('about')}
              />
            </motion.div>
          )}

          {view === 'saved' && (
            <motion.div
              key="view-saved"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="space-y-10"
            >
              <section className="space-y-4">
                <h1 className="font-display text-3xl sm:text-4xl text-[#0A0A0A]">
                  Endpoint Tersimpan
                </h1>
                {savedTools.length === 0 ? (
                  <div className="manga-panel p-10 text-center space-y-4">
                    <p className="text-sm text-[#52504A] font-medium">
                      Belum ada endpoint favorit. Klik ikon bookmark pada kartu mana pun untuk menyimpannya.
                    </p>
                    <button
                      type="button"
                      onClick={() => setView('tools')}
                      className="manga-btn-ink px-5 py-2.5 text-xs cursor-pointer"
                    >
                      Pilih Endpoint Favorit
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {savedTools.map((tool, idx) => (
                      <ToolCard
                        key={tool.id}
                        index={idx + 1}
                        tool={tool}
                        isFavorite={true}
                        onToggleFavorite={handleToggleFavorite}
                        onOpen={setActiveTool}
                      />
                    ))}
                  </div>
                )}
              </section>

              <section className="space-y-4">
                <h2 className="font-display text-2xl text-[#0A0A0A]">
                  Riwayat Request Terakhir
                </h2>
                <div className="manga-panel overflow-hidden">
                  {logs.length === 0 ? (
                    <div className="p-8 text-sm text-[#52504A] text-center font-medium">
                      Riwayat akan muncul otomatis setelah Anda menjalankan endpoint GalaxyHub.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-[#0A0A0A] text-xs font-mono text-[#FAF8F3] border-b-2 border-[#0A0A0A]">
                          <tr>
                            <th className="py-3 px-4 text-left font-bold">ENDPOINT</th>
                            <th className="py-3 px-4 text-left font-bold">KATEGORI</th>
                            <th className="py-3 px-4 text-left font-bold">STATUS</th>
                            <th className="py-3 px-4 text-right font-bold">LATENCY</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#0A0A0A]/15 bg-[#FFFFFF]">
                          {logs.map((log) => (
                            <tr key={log.id} className="hover:bg-[#F2EFE8]">
                              <td className="py-2.5 px-4 font-bold text-[#0A0A0A] whitespace-nowrap">{log.toolName}</td>
                              <td className="py-2.5 px-4 text-xs text-[#52504A] capitalize whitespace-nowrap">{log.category}</td>
                              <td className="py-2.5 px-4 text-xs font-bold whitespace-nowrap">
                                <span className={log.status === 'ok' ? 'text-[#0F7B53]' : 'text-[#D61F26]'}>
                                  {log.status === 'ok' ? 'Berhasil' : 'Gagal'}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono text-xs text-[#0A0A0A] tabular-nums whitespace-nowrap">
                                {log.latencyMs} ms
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </section>
            </motion.div>
          )}

          {view === 'about' && (
            <motion.div
              key="view-about"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
            >
              <AboutDeveloperSection
                totalEndpoints={toolsCatalog.length}
                totalCategories={Math.max(1, categoriesList.length - 1)}
              />
            </motion.div>
          )}

          {view === 'admin' && isAdmin && (
            <motion.div
              key="view-admin"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
            >
              <AdminDashboardView
                authHeader={authHeader}
                onOpenChatWithUser={handleOpenChatWithUser}
                onCatalogUpdated={refreshCatalog}
                onLiveStatusChanged={handleLiveStatusChanged}
                onAdminLimitChanged={handleAdminLimitChanged}
                onGlobalKeyStatusChanged={handleGlobalKeyStatusChanged}
                onNotificationsChanged={fetchNotifications}
                onPresenceChanged={applyPresenceSnapshot}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="border-t-[3px] border-[#0A0A0A] bg-[#0A0A0A] mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-semibold text-[#DCDAD2]">
          <div>
            © 2026 <span className="text-[#FAF8F3] font-bold">{DEVELOPER.name}</span> · GalaxyHub Tools &amp; API
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            {SOCIAL_LINKS.map((link) => (
              <a
                key={link.id}
                href={link.href}
                target={link.id === 'email' ? undefined : '_blank'}
                rel={link.id === 'email' ? undefined : 'noopener noreferrer'}
                className="manga-tap hover:text-[#FF6B6B] underline-offset-4 hover:underline transition-colors whitespace-nowrap"
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>
      </footer>

      {/* Floating Scroll-to-Top + Live Chat Triggers */}
      <div className="fixed bottom-5 right-5 z-30 flex items-center gap-2.5">
        <AnimatePresence>
          {showScrollTop && (
            <motion.button
              type="button"
              initial={{ opacity: 0, scale: 0.7, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.7, y: 14 }}
              transition={{ type: 'spring', stiffness: 400, damping: 24 }}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label="Kembali ke atas"
              title="Kembali ke atas"
              className="manga-btn-paper p-3 cursor-pointer"
            >
              <ArrowUp className="w-4 h-4 text-[#0A0A0A]" />
            </motion.button>
          )}
        </AnimatePresence>

        <motion.button
          type="button"
          whileHover={{ scale: 1.04, y: -3 }}
          whileTap={{ scale: 0.92 }}
          onClick={() => setChatOpen(true)}
          aria-label="Buka Live Chat"
          className="manga-btn-ink manga-float px-4 py-3 text-xs inline-flex items-center gap-2 cursor-pointer"
        >
          <MessageSquare className="w-4 h-4 text-[#19C37D]" />
          <span className="hidden sm:inline">{isAdmin ? 'Inbox Chat' : 'Live Chat'}</span>
          {unreadChatCount > 0 && (
            <span className="min-w-[18px] h-[18px] px-1 bg-[#D61F26] text-white border border-white font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
              {unreadChatCount > 99 ? '99+' : unreadChatCount}
            </span>
          )}
        </motion.button>
      </div>

      <ToolRunnerModal
        tool={activeTool}
        apiKey={sessionUser.apiKey}
        authHeader={authHeader}
        isAdmin={isAdmin}
        limitBalance={
          isAdmin
            ? Math.max(0, Number(adminLimit?.remaining ?? 0))
            : Math.max(0, Number(sessionUser.limitBalance ?? 0))
        }
        isFavorite={activeTool ? favorites.includes(activeTool.id) : false}
        onToggleFavorite={handleToggleFavorite}
        onClose={() => setActiveTool(null)}
        onLimitUpdated={(remaining, deducted, version) => {
          lastLocalLimitMutationAtRef.current = Date.now();
          if (typeof version === 'number' && version > limitVersionRef.current) {
            limitVersionRef.current = version;
          }
          if (isAdmin) {
            setAdminLimit((prev) =>
              prev
                ? {
                    ...prev,
                    remaining: Math.max(0, remaining),
                    used: prev.used + Math.max(0, prev.remaining - Math.max(0, remaining)),
                  }
                : null
            );
            if (deducted) {
              fetchAdminLimit();
            }
          } else {
            setSessionUser((prev) => {
              if (!prev) return prev;
              const prevVersion = Number(prev.limitVersion ?? 0);
              if (typeof version === 'number' && prevVersion > 0 && version < prevVersion) {
                return prev;
              }
              const nextBalance = Math.max(0, remaining);
              const nextUsed = deducted ? (prev.totalLimitUsed ?? 0) + 1 : (prev.totalLimitUsed ?? 0);
              const updated: AuthSessionUser = {
                ...prev,
                limitBalance: nextBalance,
                totalLimitUsed: nextUsed,
                limitVersion: typeof version === 'number' ? Math.max(prevVersion, version) : prevVersion,
              };
              persistSessionLocally(otpToken || readStoredToken(), updated);
              return updated;
            });
          }
        }}
        onOpenTopUp={() => {
          setActiveTool(null);
          setView('topup');
        }}
        onLogUsage={handleLogUsage}
      />

      <LiveChatDrawer
        open={chatOpen}
        isAdmin={isAdmin}
        currentUserEmail={sessionUser.email}
        authHeader={authHeader}
        initialTargetEmail={chatTargetEmail}
        adminOnline24h={adminOnline24h}
        aiAutoReplyEnabled={aiAutoReplyEnabled}
        onToggleAdminOnline={isAdmin ? handleToggleAdminOnline : undefined}
        onClose={() => setChatOpen(false)}
        onChatRead={handleChatRead}
      />

      <DeleteAccountModal
        open={deleteModalOpen}
        email={sessionUser.email}
        onClose={() => setDeleteModalOpen(false)}
        onConfirmDelete={handleConfirmDeleteAccount}
      />
        </div>
      )}
      <PullToRefresh />
      <OfflineIndicator />
    </>
  );
}

const ToolCard = memo(function ToolCard({
  index,
  tool,
  isFavorite,
  onToggleFavorite,
  onOpen,
}: {
  index: number;
  tool: ToolDef;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onOpen: (tool: ToolDef) => void;
}) {
  const numStr = String(index).padStart(2, '0');

  return (
    <div
      onClick={() => onOpen(tool)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(tool);
        }
      }}
      className="manga-card cv-auto p-5 flex flex-col justify-between gap-4 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D61F26] group"
    >
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="font-mono text-[11px] font-bold flex items-center gap-2">
              <span className="text-[#0A0A0A]">CH.{numStr}</span>
              <span aria-hidden="true" className="text-[#9E9B93]">·</span>
              <span className={`uppercase ${tool.needKey ? 'text-[#D61F26]' : 'text-[#52504A]'}`}>
                {tool.folder}
              </span>
            </div>
            <h3 className="font-display text-base sm:text-lg text-[#0A0A0A] leading-snug">
              {tool.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(tool.id);
            }}
            aria-label={isFavorite ? 'Hapus dari favorit' : 'Simpan favorit'}
            className={`manga-tap p-1.5 border-2 cursor-pointer shrink-0 ${
              isFavorite
                ? 'bg-[#D61F26] border-[#0A0A0A] text-white'
                : 'bg-[#FAF8F3] border-[#0A0A0A] text-[#52504A] hover:bg-[#0A0A0A] hover:text-white'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isFavorite ? 'fill-white' : ''}`} />
          </button>
        </div>
        <p className="text-xs text-[#52504A] leading-relaxed font-medium break-words">
          {tool.description}
        </p>
      </div>

      <div className="flex items-center justify-between gap-2 text-xs pt-2.5 border-t border-[#0A0A0A]/20">
        <span className={`font-mono text-[11px] break-words ${tool.needKey ? 'text-[#D61F26] font-bold' : 'text-[#52504A]'}`}>
          {tool.unlimitedLabel}
        </span>
        <span className="font-display text-xs text-[#0A0A0A] inline-flex items-center gap-0.5 shrink-0">
          BUKA
          <ArrowUpRight className="w-3.5 h-3.5 text-[#D61F26] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </span>
      </div>
    </div>
  );
});

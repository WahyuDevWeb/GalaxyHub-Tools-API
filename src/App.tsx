import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowUpRight,
  Bookmark,
  LogOut,
  Menu,
  Search,
  X,
} from 'lucide-react';
import {
  auth,
  ensureUserProfile,
  loadFavoriteToolIds,
  loadUserLogs,
  recordToolUsage,
  saveUserApiKey,
  setFavoriteTool,
  signOutFirebase,
  testConnection,
  updateUserWallpaper,
  type ToolLogRecord,
} from './firebase';
import { CATEGORIES, TOOLS_CATALOG, type ToolCategoryId, type ToolDef } from './data/toolsCatalog';
import { DEVELOPER, SOCIAL_LINKS } from './data/developer';
import { VideoBackground } from './components/VideoBackground';
import { AuthGate, type AuthSessionUser } from './components/AuthGate';
import { ToolRunnerModal } from './components/ToolRunnerModal';
import { ApiDocsView } from './components/ApiDocsView';
import { AboutDeveloperSection } from './components/AboutDeveloperSection';

type AppView = 'overview' | 'tools' | 'api' | 'saved' | 'about';

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'tools', label: 'Tools' },
  { id: 'api', label: 'API Docs' },
  { id: 'saved', label: 'Saved' },
  { id: 'about', label: 'About' },
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [firebaseToken, setFirebaseToken] = useState<string>('');
  const [otpToken, setOtpToken] = useState<string>(''); // Strictly in memory; cookie persists refresh
  const [sessionUser, setSessionUser] = useState<AuthSessionUser | null>(null);
  const sessionUserRef = useRef<AuthSessionUser | null>(null);
  useEffect(() => {
    sessionUserRef.current = sessionUser;
  }, [sessionUser]);

  const [view, setView] = useState<AppView>('overview');
  const [category, setCategory] = useState<'all' | ToolCategoryId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTool, setActiveTool] = useState<ToolDef | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [favorites, setFavorites] = useState<string[]>([]);
  const [logs, setLogs] = useState<ToolLogRecord[]>([]);
  const [videoUrl, setVideoUrl] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('galaxyhub_video_mp4') || '';
      return saved.startsWith('blob:') ? '' : saved;
    } catch {
      return '';
    }
  });

  useEffect(() => {
    testConnection();
  }, []);

  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser && fbUser.emailVerified) {
        setFirebaseUser(fbUser);
        try {
          const idToken = await fbUser.getIdToken();
          if (!active) return;
          setFirebaseToken(idToken);

          const meResp = await fetch('/api/auth/me', {
            credentials: 'same-origin',
            headers: {
              Authorization: `Bearer ${idToken}`,
              'X-Requested-With': 'GalaxyHub',
            },
          });
          let serverKey = `glx_${fbUser.uid.slice(0, 18)}`;
          let serverRequests = 0;
          if (meResp.ok) {
            const meData = await meResp.json();
            if (meData?.user?.apiKey) {
              serverKey = meData.user.apiKey;
              serverRequests = Number(meData.user.totalRequests || 0);
            }
          }

          const profile = await ensureUserProfile(fbUser, serverKey);
          if (!active) return;
          setSessionUser({
            id: fbUser.uid,
            email: profile.email,
            name: profile.displayName,
            provider: 'google',
            emailVerified: true,
            apiKey: serverKey.startsWith('glx_') ? serverKey : profile.apiKey,
            totalRequests: Math.max(profile.totalRequests, serverRequests),
          });

          if (profile.wallpaperUrl && /\.mp4($|\?)/i.test(profile.wallpaperUrl)) {
            setVideoUrl(profile.wallpaperUrl);
          }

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
          setSessionUser({
            id: fbUser.uid,
            email: fbUser.email || '',
            name: fbUser.displayName || 'Developer',
            provider: 'google',
            emailVerified: true,
            apiKey: `glx_${fbUser.uid.slice(0, 16)}`,
            totalRequests: 0,
          });
        }
        if (active) setAuthReady(true);
        return;
      }

      setFirebaseUser(null);
      setFirebaseToken('');

      // Check HttpOnly persistent session cookie before treating user as logged out
      if (sessionUserRef.current?.provider === 'email-otp') {
        if (active) setAuthReady(true);
        return;
      }

      try {
        const resp = await fetch('/api/auth/me', {
          credentials: 'same-origin',
          headers: { 'X-Requested-With': 'GalaxyHub' },
        });
        if (resp.ok) {
          const data = await resp.json();
          if (active && data?.user) {
            setSessionUser(data.user);
            setAuthReady(true);
            return;
          }
        }
      } catch {
        // Ignore network error during initial session check
      }

      if (active) {
        setSessionUser(null);
        setFavorites([]);
        setLogs([]);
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
    return '';
  }, [otpToken, firebaseToken]);

  const handleEmailAuthenticated = useCallback((token: string, user: AuthSessionUser) => {
    setOtpToken(token);
    setSessionUser(user);
    setView('overview');
  }, []);

  const handleSignOut = async () => {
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

  const handleRegenerateKey = async () => {
    if (!sessionUser) return;
    try {
      const headers: Record<string, string> = { 'X-Requested-With': 'GalaxyHub' };
      if (authHeader) headers.Authorization = authHeader;
      const resp = await fetch('/api/auth/regenerate-key', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
      });
      const data = await resp.json();
      if (resp.ok && data?.user?.apiKey) {
        setSessionUser((prev) => (prev ? { ...prev, apiKey: data.user.apiKey } : prev));
        if (firebaseUser) {
          await saveUserApiKey(firebaseUser.uid, data.user.apiKey).catch(() => {});
        }
      }
    } catch (err) {
      console.warn('Failed to rotate key:', err);
    }
  };

  const handleSaveVideoUrl = async (url: string) => {
    setVideoUrl(url);
    if (!url.startsWith('blob:')) {
      try {
        if (url) localStorage.setItem('galaxyhub_video_mp4', url);
        else localStorage.removeItem('galaxyhub_video_mp4');
      } catch {
        // ignore storage errors
      }
      if (firebaseUser && sessionUser) {
        await updateUserWallpaper(firebaseUser.uid, sessionUser.name, url).catch(() => {});
      }
    }
  };

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return TOOLS_CATALOG.filter((tool) => {
      const catMatch = category === 'all' || tool.category === category;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.category.toLowerCase().includes(q) ||
        (tool.endpoint || '').toLowerCase().includes(q)
      );
    });
  }, [category, searchQuery]);

  const savedTools = useMemo(
    () => TOOLS_CATALOG.filter((t) => favorites.includes(t.id)),
    [favorites]
  );

  const featuredTools = useMemo(() => {
    const picks = [
      'tiktok-downloader',
      'ai-chat',
      'github-user',
      'jadwal-sholat',
      'quran-surah',
      'anime-search',
      'weather-forecast',
      'qr-generator',
      'json-formatter',
    ];
    return picks.map((id) => TOOLS_CATALOG.find((t) => t.id === id)).filter(Boolean) as ToolDef[];
  }, []);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0D0E14] flex items-center justify-center p-6">
        <VideoBackground videoUrl={videoUrl} />
        <div className="comic-panel-gold px-7 py-5 font-display text-base font-bold text-[#FFC93C]">
          Memuat Markas GalaxyHub...
        </div>
      </div>
    );
  }

  if (!sessionUser) {
    return (
      <div className="relative min-h-screen">
        <VideoBackground videoUrl={videoUrl} />
        <AuthGate onEmailAuthenticated={handleEmailAuthenticated} />
      </div>
    );
  }

  const firstName = sessionUser.name.split(' ')[0] || 'User';

  return (
    <div className="relative min-h-screen flex flex-col">
      <VideoBackground videoUrl={videoUrl} />

      {/* Top Navigation Bar (Strict 3-zone contract) */}
      <header className="sticky top-0 z-30 bg-[#0B0B10]/95 backdrop-blur-md border-b-[3px] border-[#FFC93C]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand stamp */}
          <button
            type="button"
            onClick={() => setView('overview')}
            className="font-display text-xl font-extrabold tracking-tight bg-[#FFC93C] text-[#0B0B10] border-2 border-[#0B0B10] shadow-[3px_3px_0px_#2D6BFF] px-3 py-0.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            GALAXYHUB
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6" aria-label="Navigasi utama">
            {NAV_ITEMS.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`relative py-1 text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'text-[#FFC93C]' : 'text-[#D8CEBB] hover:text-white'
                  }`}
                >
                  {item.label}
                  {active && (
                    <motion.span
                      layoutId="comicNavUnderline"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute left-0 right-0 -bottom-1 h-[3px] bg-[#FFC93C]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleSignOut}
              className="hidden md:inline-flex items-center gap-2 comic-btn-dark px-3.5 py-1.5 text-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="truncate max-w-[110px]">{firstName}</span>
              <LogOut className="w-3.5 h-3.5 text-[#FFC93C]" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label="Menu navigasi"
              className="md:hidden comic-btn-dark p-2 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.14 }}
              className="md:hidden border-t-2 border-[#2A2D42] px-4 py-3 space-y-1.5 bg-[#0B0B10]"
            >
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setView(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full text-left px-3.5 py-2.5 text-sm font-bold border-2 cursor-pointer ${
                    view === item.id
                      ? 'bg-[#FFC93C] text-[#0B0B10] border-[#0B0B10]'
                      : 'text-[#F6EFE2] border-transparent hover:border-[#2A2D42]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full text-left px-3.5 py-2.5 text-sm font-bold text-[#FF4D4D] flex items-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Keluar ({firstName})</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <AnimatePresence mode="wait">
          {view === 'overview' && (
            <motion.div
              key="view-overview"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="space-y-12"
            >
              {/* Collector Cream Comic Hero Billboard */}
              <section className="comic-panel-cream halftone-light p-8 sm:p-12 lg:p-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end relative overflow-hidden">
                <div className="lg:col-span-8 space-y-5">
                  <div className="font-mono text-xs font-bold text-[#2D6BFF]">
                    Halo, {sessionUser.name} · Akun Email Terverifikasi
                  </div>
                  <h1 className="font-display text-4xl sm:text-6xl font-extrabold tracking-tight text-[#0B0B10] leading-[1.03]">
                    Markas 68+ Tools &amp; REST API Tanpa Ribet.
                  </h1>
                  <p className="text-sm sm:text-base text-[#35322C] leading-relaxed max-w-2xl font-medium">
                    Downloader TikTok &amp; YouTube, AI Studio, Stalker GitHub &amp; NPM, Jadwal Sholat, Al-Quran, Anime, sampai utilitas developer lokal — semua kencang dan bebas gimmick.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setView('tools')}
                      className="comic-btn-gold px-6 py-3 text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <span>Buka Semua Tools</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setView('api')}
                      className="comic-btn-cobalt px-6 py-3 text-sm cursor-pointer whitespace-nowrap"
                    >
                      Dokumentasi API
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-4 flex flex-col gap-3">
                  <div className="bg-[#0B0B10] text-[#F6EFE2] border-[2.5px] border-[#0B0B10] p-5 shadow-[5px_5px_0px_#FF4D4D]">
                    <div className="font-mono text-[11px] font-bold text-[#FFC93C]">CREATOR EDITION</div>
                    <div className="font-display text-xl font-extrabold mt-1">{DEVELOPER.name}</div>
                    <p className="text-xs text-[#D8CEBB] mt-1">
                      Siap deploy instan lewat GitHub &amp; Vercel. Dukungan penuh video background MP4.
                    </p>
                  </div>
                </div>
              </section>

              {/* Full-width 4-Column Numbered Stat Strip */}
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { num: '01', label: 'Tools Siap Pakai', value: String(TOOLS_CATALOG.length), accent: 'text-[#FFC93C]' },
                  { num: '02', label: 'Kategori Lengkap', value: String(CATEGORIES.length - 1), accent: 'text-[#2D6BFF]' },
                  { num: '03', label: 'Tool Tersimpan', value: String(favorites.length), accent: 'text-[#F6EFE2]' },
                  { num: '04', label: 'Total Request Anda', value: String(sessionUser.totalRequests), accent: 'text-[#FF4D4D]' },
                ].map((stat) => (
                  <div key={stat.label} className="comic-panel p-5 flex flex-col justify-between gap-2">
                    <div className="flex items-center justify-between font-mono text-[11px] font-bold text-[#8E8A80]">
                      <span>{stat.label}</span>
                      <span>{stat.num}</span>
                    </div>
                    <div className={`font-mono text-3xl sm:text-4xl font-bold tabular-nums ${stat.accent}`}>
                      {stat.value}
                    </div>
                  </div>
                ))}
              </section>

              {/* Popular Tools Comic Grid */}
              <section className="space-y-5">
                <div className="flex items-end justify-between gap-4 border-b-2 border-[#2A2D42] pb-3">
                  <div>
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F6EFE2]">
                      Tools Andalan
                    </h2>
                    <p className="text-sm text-[#D8CEBB] mt-0.5">Langsung pakai tanpa delay.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setView('tools')}
                    className="comic-btn-gold px-4 py-1.5 text-xs whitespace-nowrap cursor-pointer"
                  >
                    Lihat semua ({TOOLS_CATALOG.length})
                  </button>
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
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div>
                  <div className="inline-block bg-[#FFC93C] text-[#0B0B10] border-2 border-[#0B0B10] px-2.5 py-0.5 font-mono text-[11px] font-bold shadow-[2px_2px_0px_#0B0B10] mb-2">
                    KATALOG LENGKAP
                  </div>
                  <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F6EFE2]">
                    Semua Tools ({filteredTools.length})
                  </h1>
                </div>

                <div className="relative w-full lg:w-80">
                  <Search className="w-4 h-4 text-[#FFC93C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari tool atau endpoint..."
                    className="comic-input w-full pl-10 pr-4 py-2.5 text-sm font-medium"
                  />
                </div>
              </div>

              {/* Bold Tactile Category Filter Bar */}
              <div className="flex items-center gap-2 overflow-x-auto pb-2">
                {CATEGORIES.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                        active ? 'comic-btn-gold' : 'comic-btn-dark'
                      }`}
                    >
                      {cat.shortLabel}
                    </button>
                  );
                })}
              </div>

              {filteredTools.length === 0 ? (
                <div className="comic-panel p-12 text-center space-y-3">
                  <p className="text-sm text-[#D8CEBB]">Tidak ada tool yang cocok dengan pencarian Anda.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setCategory('all');
                    }}
                    className="comic-btn-gold px-5 py-2 text-xs cursor-pointer"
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
                onRegenerateKey={handleRegenerateKey}
                onOpenTool={setActiveTool}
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
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F6EFE2]">
                  Tools Tersimpan
                </h1>
                {savedTools.length === 0 ? (
                  <div className="comic-panel p-10 text-center space-y-4">
                    <p className="text-sm text-[#D8CEBB]">
                      Belum ada tool favorit. Klik ikon bookmark pada kartu tool mana pun untuk menyimpannya.
                    </p>
                    <button
                      type="button"
                      onClick={() => setView('tools')}
                      className="comic-btn-gold px-5 py-2.5 text-xs cursor-pointer"
                    >
                      Pilih Tool Favorit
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
                <h2 className="font-display text-2xl font-extrabold text-[#F6EFE2]">
                  Riwayat Request Terakhir
                </h2>
                <div className="comic-panel overflow-hidden">
                  {logs.length === 0 ? (
                    <div className="p-8 text-sm text-[#D8CEBB] text-center">
                      Riwayat akan muncul otomatis setelah Anda menjalankan endpoint API atau AI Studio.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-[#0B0B10] text-xs font-mono text-[#FFC93C] border-b-2 border-[#FFC93C]">
                          <tr>
                            <th className="py-3 px-4 text-left font-bold">TOOL</th>
                            <th className="py-3 px-4 text-left font-bold">KATEGORI</th>
                            <th className="py-3 px-4 text-left font-bold">STATUS</th>
                            <th className="py-3 px-4 text-right font-bold">LATENCY</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#2A2D42]">
                          {logs.map((log) => (
                            <tr key={log.id}>
                              <td className="py-2.5 px-4 font-semibold text-white whitespace-nowrap">{log.toolName}</td>
                              <td className="py-2.5 px-4 text-xs text-[#D8CEBB] capitalize whitespace-nowrap">{log.category}</td>
                              <td className="py-2.5 px-4 text-xs font-bold whitespace-nowrap">
                                <span className={log.status === 'ok' ? 'text-[#FFC93C]' : 'text-[#FF4D4D]'}>
                                  {log.status === 'ok' ? 'Berhasil' : 'Gagal'}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono text-xs text-[#F6EFE2] tabular-nums whitespace-nowrap">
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
                videoUrl={videoUrl}
                onSaveVideoUrl={handleSaveVideoUrl}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Bold Comic Footer */}
      <footer className="border-t-[3px] border-[#0B0B10] bg-[#0B0B10] mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-semibold text-[#D8CEBB]">
          <div>
            © 2026 <span className="text-[#FFC93C] font-bold">{DEVELOPER.name}</span> · GalaxyHub Tools &amp; API
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            {SOCIAL_LINKS.map((link) => (
              <a
                key={link.id}
                href={link.href}
                target={link.id === 'email' ? undefined : '_blank'}
                rel={link.id === 'email' ? undefined : 'noopener noreferrer'}
                className="hover:text-[#FFC93C] underline-offset-4 hover:underline transition-colors whitespace-nowrap"
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>
      </footer>

      <ToolRunnerModal
        tool={activeTool}
        apiKey={sessionUser.apiKey}
        authHeader={authHeader}
        isFavorite={activeTool ? favorites.includes(activeTool.id) : false}
        onToggleFavorite={handleToggleFavorite}
        onClose={() => setActiveTool(null)}
        onLogUsage={handleLogUsage}
      />
    </div>
  );
}

function ToolCard({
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
  const accentColor =
    tool.category === 'ai'
      ? 'text-[#FF4D4D]'
      : tool.category === 'downloader'
      ? 'text-[#FFC93C]'
      : tool.category === 'stalker'
      ? 'text-[#2D6BFF]'
      : 'text-[#D8CEBB]';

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
      className="comic-card p-5 flex flex-col justify-between gap-4 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC93C]"
    >
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="font-mono text-[11px] font-bold flex items-center gap-2">
              <span className="text-[#FFC93C]">#{numStr}</span>
              <span aria-hidden="true" className="text-[#565A75]">/</span>
              <span className={`uppercase ${accentColor}`}>{tool.category}</span>
            </div>
            <h3 className="font-display text-lg font-extrabold text-[#F6EFE2] leading-snug">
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
            className={`p-1.5 border-2 transition-colors cursor-pointer shrink-0 ${
              isFavorite
                ? 'bg-[#FFC93C] border-[#0B0B10] text-[#0B0B10]'
                : 'bg-[#0F111A] border-[#2C2F44] text-[#8E8A80] hover:border-[#FFC93C] hover:text-[#FFC93C]'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isFavorite ? 'fill-[#0B0B10]' : ''}`} />
          </button>
        </div>
        <p className="text-xs text-[#C7BFAE] leading-relaxed line-clamp-2">
          {tool.description}
        </p>
      </div>

      <div className="flex items-center justify-between gap-2 text-xs pt-2 border-t border-[#2A2D42]">
        <span className="font-mono text-[11px] text-[#8E8A80] truncate">{tool.unlimitedLabel}</span>
        <span className="font-display text-xs font-extrabold text-[#FFC93C] inline-flex items-center gap-0.5 shrink-0">
          BUKA
          <ArrowUpRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { StarfieldBackground } from './components/StarfieldBackground';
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
  const [otpToken, setOtpToken] = useState<string>(''); // Kept strictly in memory (never localStorage)
  const [sessionUser, setSessionUser] = useState<AuthSessionUser | null>(null);

  const [view, setView] = useState<AppView>('overview');
  const [category, setCategory] = useState<'all' | ToolCategoryId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTool, setActiveTool] = useState<ToolDef | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [favorites, setFavorites] = useState<string[]>([]);
  const [logs, setLogs] = useState<ToolLogRecord[]>([]);
  const [wallpaperUrl, setWallpaperUrl] = useState<string>(() => {
    try {
      return localStorage.getItem('galaxyhub_wallpaper') || '';
    } catch {
      return '';
    }
  });

  // Startup Firestore connectivity test
  useEffect(() => {
    testConnection();
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser && fbUser.emailVerified) {
        setFirebaseUser(fbUser);
        try {
          const idToken = await fbUser.getIdToken();
          setFirebaseToken(idToken);

          // Sync with server session account to get personal API key
          const meResp = await fetch('/api/auth/me', {
            headers: { Authorization: `Bearer ${idToken}` },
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
          setSessionUser({
            id: fbUser.uid,
            email: profile.email,
            name: profile.displayName,
            provider: 'google',
            emailVerified: true,
            apiKey: serverKey.startsWith('glx_') ? serverKey : profile.apiKey,
            totalRequests: Math.max(profile.totalRequests, serverRequests),
          });

          if (profile.wallpaperUrl) {
            setWallpaperUrl(profile.wallpaperUrl);
          }

          const [favIds, history] = await Promise.all([
            loadFavoriteToolIds(fbUser.uid),
            loadUserLogs(fbUser.uid),
          ]);
          setFavorites(favIds);
          setLogs(history);
        } catch (err) {
          console.error('Auth sync error:', err);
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
      } else {
        setFirebaseUser(null);
        setFirebaseToken('');
        if (!otpToken) {
          setSessionUser(null);
          setFavorites([]);
          setLogs([]);
        }
      }
      setAuthReady(true);
    });
    return unsub;
  }, [otpToken]);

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
    if (!authHeader) return;
    try {
      const resp = await fetch('/api/auth/regenerate-key', {
        method: 'POST',
        headers: { Authorization: authHeader },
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

  const handleSaveWallpaper = async (url: string) => {
    setWallpaperUrl(url);
    try {
      if (url) localStorage.setItem('galaxyhub_wallpaper', url);
      else localStorage.removeItem('galaxyhub_wallpaper');
    } catch {
      // ignore storage errors
    }
    if (firebaseUser && sessionUser) {
      await updateUserWallpaper(firebaseUser.uid, sessionUser.name, url).catch(() => {});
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
      <div className="min-h-screen bg-[#050712] flex items-center justify-center">
        <StarfieldBackground customWallpaperUrl={wallpaperUrl} />
        <div className="glass-panel rounded-2xl px-6 py-4 text-sm text-slate-300">
          Menyiapkan ruang kerja GalaxyHub...
        </div>
      </div>
    );
  }

  if (!sessionUser) {
    return (
      <div className="relative min-h-screen">
        <StarfieldBackground customWallpaperUrl={wallpaperUrl} />
        <AuthGate
          onEmailAuthenticated={handleEmailAuthenticated}
          onGoogleAuthenticated={async () => {}}
        />
      </div>
    );
  }

  const firstName = sessionUser.name.split(' ')[0] || 'User';

  return (
    <div className="relative min-h-screen flex flex-col">
      <StarfieldBackground customWallpaperUrl={wallpaperUrl} />

      {/* Top Navigation Bar (Strict 3-zone contract) */}
      <header className="sticky top-0 z-30 glass-panel border-x-0 border-t-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => setView('overview')}
            className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            GalaxyHub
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
                  className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'text-white' : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {item.label}
                  {active && (
                    <motion.span
                      layoutId="navUnderline"
                      transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                      className="absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full bg-gradient-to-r from-cyan-400 to-violet-400"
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
              className="hidden md:inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900/75 border border-slate-700/70 hover:border-cyan-400/40 text-xs font-medium text-slate-100 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <span className="truncate max-w-[110px]">{firstName}</span>
              <LogOut className="w-3.5 h-3.5 text-slate-400" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label="Menu navigasi"
              className="md:hidden p-2 rounded-xl bg-slate-900/75 border border-slate-700/70 text-slate-200 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.16 }}
              className="md:hidden border-t border-slate-800/80 px-4 py-3 space-y-1 bg-[#070b1d]/95 backdrop-blur-xl"
            >
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setView(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium ${
                    view === item.id ? 'bg-cyan-500/15 text-cyan-200' : 'text-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-rose-300 flex items-center gap-2"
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
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-12"
            >
              {/* Hero Showcase */}
              <section className="glass-panel rounded-3xl p-8 sm:p-12 lg:p-14 flex flex-col justify-between gap-8">
                <div className="max-w-3xl space-y-4">
                  <p className="text-xs font-medium text-cyan-300">
                    Selamat datang, {sessionUser.name} · Email terverifikasi
                  </p>
                  <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-white leading-[1.12]">
                    Pusat Tools Digital &amp; REST API Tanpa Ribet
                  </h1>
                  <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                    Nikmati 68+ alat praktis mulai dari Downloader, AI Studio, Stalker, Jadwal Sholat, Al-Quran, Anime, hingga utilitas developer instan dalam satu dashboard cepat.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setView('tools')}
                    className="neon-cta px-6 py-3 rounded-xl text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <span>Jelajahi Semua Tools</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('api')}
                    className="px-6 py-3 rounded-xl bg-slate-900/70 border border-slate-700/80 hover:border-cyan-400/40 text-sm font-medium text-slate-100 cursor-pointer whitespace-nowrap"
                  >
                    Buka Dokumentasi API
                  </button>
                </div>
              </section>

              {/* Full-width 4-column summary strip */}
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total Tools Siap Pakai', value: String(TOOLS_CATALOG.length) },
                  { label: 'Kategori Layanan', value: String(CATEGORIES.length - 1) },
                  { label: 'Tool Tersimpan', value: String(favorites.length) },
                  { label: 'Permintaan Anda', value: String(sessionUser.totalRequests) },
                ].map((stat) => (
                  <div key={stat.label} className="glass-panel rounded-2xl p-5">
                    <div className="text-xs text-slate-400">{stat.label}</div>
                    <div className="font-mono text-2xl sm:text-3xl font-semibold text-white mt-2 tabular-nums">
                      {stat.value}
                    </div>
                  </div>
                ))}
              </section>

              {/* Featured Quick Launch */}
              <section className="space-y-5">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <h2 className="font-display text-2xl font-semibold text-white">Tools Pilihan Populer</h2>
                    <p className="text-sm text-slate-400 mt-1">Paling sering dipakai untuk kebutuhan harian dan pengembangan bot.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setView('tools')}
                    className="text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap cursor-pointer"
                  >
                    Lihat semua ({TOOLS_CATALOG.length})
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {featuredTools.map((tool) => (
                    <ToolCard
                      key={tool.id}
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
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-6"
            >
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white">
                    Katalog Tools Lengkap
                  </h1>
                  <p className="text-sm text-slate-400 mt-1 tabular-nums">
                    Menampilkan {filteredTools.length} dari {TOOLS_CATALOG.length} tools aktif.
                  </p>
                </div>

                <div className="relative w-full lg:w-80">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari tool atau endpoint..."
                    className="glass-input w-full rounded-xl pl-10 pr-4 py-2.5 text-sm"
                  />
                </div>
              </div>

              {/* Category Filter Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
                {CATEGORIES.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`relative px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active ? 'text-white' : 'text-slate-400 hover:text-slate-200 bg-slate-950/45 border border-slate-800/70'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="categoryActiveBg"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-xl bg-gradient-to-r from-cyan-500/25 to-violet-500/25 border border-cyan-400/40"
                        />
                      )}
                      <span className="relative z-10">{cat.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              {filteredTools.length === 0 ? (
                <div className="glass-panel rounded-2xl p-12 text-center space-y-3">
                  <p className="text-sm text-slate-300">Tidak ada tool yang cocok dengan pencarian Anda.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setCategory('all');
                    }}
                    className="text-xs font-medium text-cyan-300 hover:underline cursor-pointer"
                  >
                    Reset filter
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredTools.map((tool) => (
                    <ToolCard
                      key={tool.id}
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
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            >
              <ApiDocsView
                apiKey={sessionUser.apiKey}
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
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-10"
            >
              <section className="space-y-4">
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white">Tools Tersimpan</h1>
                {savedTools.length === 0 ? (
                  <div className="glass-panel rounded-2xl p-10 text-center space-y-3">
                    <p className="text-sm text-slate-400">Belum ada tool favorit. Tekan ikon bookmark pada kartu tool mana pun untuk menyimpannya di sini.</p>
                    <button
                      type="button"
                      onClick={() => setView('tools')}
                      className="neon-cta px-5 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                    >
                      Pilih Tool Favorit
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {savedTools.map((tool) => (
                      <ToolCard
                        key={tool.id}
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
                <h2 className="font-display text-xl font-semibold text-white">Riwayat Penggunaan Terakhir</h2>
                <div className="glass-panel rounded-2xl overflow-hidden">
                  {logs.length === 0 ? (
                    <div className="p-8 text-sm text-slate-400 text-center">
                      Riwayat akan muncul otomatis setelah Anda menjalankan endpoint API atau AI Studio.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-slate-950/75 text-xs text-slate-400 border-b border-slate-800/80">
                          <tr>
                            <th className="py-3 px-4 text-left font-medium">Tool</th>
                            <th className="py-3 px-4 text-left font-medium">Kategori</th>
                            <th className="py-3 px-4 text-left font-medium">Status</th>
                            <th className="py-3 px-4 text-right font-medium">Latency</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/50">
                          {logs.map((log) => (
                            <tr key={log.id}>
                              <td className="py-2.5 px-4 text-white whitespace-nowrap">{log.toolName}</td>
                              <td className="py-2.5 px-4 text-xs text-slate-400 capitalize whitespace-nowrap">{log.category}</td>
                              <td className="py-2.5 px-4 text-xs whitespace-nowrap">
                                <span className={log.status === 'ok' ? 'text-cyan-300' : 'text-rose-300'}>
                                  {log.status === 'ok' ? 'Berhasil' : 'Gagal'}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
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
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            >
              <AboutDeveloperSection
                wallpaperUrl={wallpaperUrl}
                onSaveWallpaper={handleSaveWallpaper}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Quiet Footer with Developer Info */}
      <footer className="border-t border-slate-800/60 bg-slate-950/50 backdrop-blur-xl mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div>
            © 2026 <span className="text-slate-200 font-medium">{DEVELOPER.name}</span> · GalaxyHub Tools &amp; API
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4">
            {SOCIAL_LINKS.map((link) => (
              <a
                key={link.id}
                href={link.href}
                target={link.id === 'email' ? undefined : '_blank'}
                rel={link.id === 'email' ? undefined : 'noopener noreferrer'}
                className="hover:text-cyan-300 transition-colors whitespace-nowrap"
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>
      </footer>

      {/* Interactive Tool Runner Modal */}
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
  tool,
  isFavorite,
  onToggleFavorite,
  onOpen,
}: {
  tool: ToolDef;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onOpen: (tool: ToolDef) => void;
}) {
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
      className="glass-card rounded-2xl p-5 flex flex-col justify-between gap-4 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
    >
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-base font-semibold text-white leading-snug">
            {tool.name}
          </h3>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(tool.id);
            }}
            aria-label={isFavorite ? 'Hapus dari favorit' : 'Simpan favorit'}
            className="p-1.5 rounded-lg text-slate-500 hover:text-cyan-300 transition-colors cursor-pointer shrink-0"
          >
            <Bookmark className={`w-4 h-4 ${isFavorite ? 'fill-cyan-300 text-cyan-300' : ''}`} />
          </button>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
          {tool.description}
        </p>
      </div>

      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 pt-1">
        <span className="truncate capitalize">
          {tool.category} · {tool.unlimitedLabel}
        </span>
        <span className="text-cyan-300 font-medium inline-flex items-center gap-0.5 shrink-0">
          Buka
          <ArrowUpRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </div>
  );
}

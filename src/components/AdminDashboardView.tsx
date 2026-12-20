import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Coins,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MessageSquare,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';

interface AdminStats {
  totalUsers: number;
  onlineUsers: number;
  upstreamLimitTotal: number;
  upstreamLimitUsed: number;
  upstreamLimitRemaining: number;
  totalUserLimitsDistributed: number;
  totalUserLimitsUsed: number;
  defaultSignupLimit: number;
  globalKeyConfigured: boolean;
  globalApiKey: string;
  topupDashboardUrl: string;
  unreadAdminChats: number;
  unreadAdminNotifs: number;
  updatedAt: string;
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
  totalRequests: number;
  channelJoined: boolean;
  apiKey: string;
  online: boolean;
  createdAt: string;
}

interface AdminDashboardViewProps {
  authHeader: string;
  preselectedLimitEmail?: string | null;
  onClearPreselectedLimit?: () => void;
  onOpenChatWithUser: (email: string) => void;
  onGlobalConfigSaved: () => void;
}

export function AdminDashboardView({
  authHeader,
  preselectedLimitEmail,
  onClearPreselectedLimit,
  onOpenChatWithUser,
  onGlobalConfigSaved,
}: AdminDashboardViewProps) {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [userSearch, setUserSearch] = useState('');

  // Global Config Form
  const [globalKeyInput, setGlobalKeyInput] = useState('');
  const [showGlobalKey, setShowGlobalKey] = useState(false);
  const [upstreamTotalInput, setUpstreamTotalInput] = useState('');
  const [addUpstreamInput, setAddUpstreamInput] = useState('');
  const [defaultSignupInput, setDefaultSignupInput] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);
  const [testingKey, setTestingKey] = useState(false);

  // Add Limit Dialog State
  const [limitTarget, setLimitTarget] = useState<AdminUserRow | null>(null);
  const [limitAmount, setLimitAmount] = useState('500');
  const [limitMode, setLimitMode] = useState<'add' | 'set'>('add');
  const [limitNote, setLimitNote] = useState('');
  const [savingLimit, setSavingLimit] = useState(false);

  // Notification Dialog State
  const [notifTarget, setNotifTarget] = useState<string>('all');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifType, setNotifType] = useState<'topup' | 'system'>('topup');
  const [sendingNotif, setSendingNotif] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  // Delete Confirm State
  const [deleteTargetEmail, setDeleteTargetEmail] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const buildHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { 'X-Requested-With': 'GalaxyHub' };
    if (authHeader) h.Authorization = authHeader;
    return h;
  }, [authHeader]);

  const loadOverview = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const resp = await fetch('/api/admin/overview', {
          credentials: 'same-origin',
          headers: buildHeaders(),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          setError(data.error || 'Gagal memuat dashboard Admin.');
          return;
        }
        setError('');
        setStats(data.stats as AdminStats);
        setUsers((data.users || []) as AdminUserRow[]);
        if (!silent) {
          setGlobalKeyInput(data.stats?.globalApiKey || '');
          setUpstreamTotalInput(String(data.stats?.upstreamLimitTotal ?? 0));
          setDefaultSignupInput(String(data.stats?.defaultSignupLimit ?? 50));
        }
      } catch {
        setError('Gagal terhubung ke server Admin.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [buildHeaders]
  );

  useEffect(() => {
    loadOverview(false);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadOverview(true);
      }
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [loadOverview]);

  useEffect(() => {
    if (!preselectedLimitEmail || users.length === 0) return;
    const match = users.find((u) => u.email.toLowerCase() === preselectedLimitEmail.toLowerCase());
    if (match) {
      setLimitTarget(match);
      setLimitMode('add');
      setLimitAmount('500');
      setLimitNote('');
      onClearPreselectedLimit?.();
    }
  }, [preselectedLimitEmail, users, onClearPreselectedLimit]);

  const handleSaveGlobalConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setBanner(null);
    try {
      const payload: Record<string, unknown> = {
        globalApiKey: globalKeyInput.trim(),
        defaultSignupLimit: Math.max(0, Number(defaultSignupInput) || 0),
      };
      const addVal = Number(addUpstreamInput);
      if (Number.isFinite(addVal) && addVal > 0) {
        payload.addUpstreamLimit = Math.floor(addVal);
      } else {
        payload.upstreamLimitTotal = Math.max(0, Number(upstreamTotalInput) || 0);
      }

      const resp = await fetch('/api/admin/global-config', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          ...buildHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setBanner({ type: 'err', text: data.error || 'Gagal menyimpan konfigurasi global.' });
        return;
      }
      setAddUpstreamInput('');
      setUpstreamTotalInput(String(data.globalConfig?.upstreamLimitTotal ?? upstreamTotalInput));
      setBanner({
        type: 'ok',
        text: 'Konfigurasi API Key Default & Kuota Server berhasil disimpan. Semua user otomatis memakai key ini.',
      });
      await loadOverview(true);
      onGlobalConfigSaved();
    } catch {
      setBanner({ type: 'err', text: 'Koneksi gagal saat menyimpan konfigurasi.' });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleTestGlobalKey = async () => {
    if (!globalKeyInput.trim()) {
      setBanner({ type: 'err', text: 'Masukkan API Key Default terlebih dahulu sebelum tes.' });
      return;
    }
    setTestingKey(true);
    setBanner(null);
    try {
      const resp = await fetch('/api/nexa/test-key', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          ...buildHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ nexaApiKey: globalKeyInput.trim() }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.ok === false) {
        setBanner({ type: 'err', text: data.error || 'API Key ditolak oleh server.' });
        return;
      }
      setBanner({ type: 'ok', text: data.message || 'API Key aktif & terhubung!' });
    } catch {
      setBanner({ type: 'err', text: 'Gagal menghubungi server pengujian.' });
    } finally {
      setTestingKey(false);
    }
  };

  const handleSaveUserLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!limitTarget) return;
    setSavingLimit(true);
    setBanner(null);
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
          amount: Math.max(0, Number(limitAmount) || 0),
          mode: limitMode,
          note: limitNote.trim(),
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setBanner({ type: 'err', text: data.error || 'Gagal memperbarui limit user.' });
        return;
      }
      setBanner({
        type: 'ok',
        text: `Limit ${limitTarget.name} berhasil diperbarui${
          limitMode === 'add' ? ' & notifikasi pembelian berhasil dikirim otomatis!' : '.'
        }`,
      });
      setLimitTarget(null);
      setLimitNote('');
      await loadOverview(true);
    } catch {
      setBanner({ type: 'err', text: 'Koneksi gagal saat mengubah limit user.' });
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
          type: notifType,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setBanner({ type: 'err', text: data.error || 'Gagal mengirim notifikasi.' });
        return;
      }
      setBanner({
        type: 'ok',
        text: `Notifikasi berhasil dikirim ke ${data.sent ?? 1} user!`,
      });
      setNotifOpen(false);
      setNotifTitle('');
      setNotifBody('');
    } catch {
      setBanner({ type: 'err', text: 'Koneksi gagal saat mengirim notifikasi.' });
    } finally {
      setSendingNotif(false);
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
      setBanner({ type: 'ok', text: `Akun ${email} berhasil dihapus permanen.` });
      setDeleteTargetEmail(null);
      await loadOverview(true);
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

  if (loading && !stats) {
    return (
      <div className="manga-panel p-12 text-center font-mono text-sm font-bold text-[#0A0A0A] flex items-center justify-center gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-[#D61F26]" />
        <span>Memuat Control Panel Admin...</span>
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

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 manga-stamp px-2.5 py-0.5 text-[11px]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>OWNER FULL ACCESS</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl text-[#0A0A0A]">
            Dashboard Admin &amp; Kontrol Limit
          </h1>
          <p className="text-sm text-[#52504A] font-medium max-w-2xl">
            Kelola API Key Default seluruh user, pantau total limit real-time, tambah saldo limit user, kirim notifikasi pembelian, dan balas Live Chat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setNotifTarget('all');
              setNotifType('system');
              setNotifOpen(true);
            }}
            className="manga-btn-ink px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Broadcast Notif</span>
          </button>
          <button
            type="button"
            onClick={() => loadOverview(true)}
            className="manga-btn-paper px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Segarkan</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          role="alert"
          className={`border-[3px] border-[#0A0A0A] px-4 py-3 shadow-[4px_4px_0px_#0A0A0A] flex items-center justify-between gap-3 text-xs sm:text-sm font-bold ${
            banner.type === 'ok' ? 'bg-[#0F7B53] text-white' : 'bg-[#D61F26] text-white'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="p-1 text-white/80 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Real-time KPI Strip */}
      {stats && (
        <section className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
          {[
            {
              label: 'Total Limit Server',
              value: stats.upstreamLimitTotal.toLocaleString('id-ID'),
              color: 'text-[#0A0A0A]',
            },
            {
              label: 'Sisa Limit Server',
              value: stats.upstreamLimitRemaining.toLocaleString('id-ID'),
              color: stats.upstreamLimitRemaining > 0 ? 'text-[#0F7B53]' : 'text-[#D61F26]',
            },
            {
              label: 'Total Dipakai Web',
              value: stats.upstreamLimitUsed.toLocaleString('id-ID'),
              color: 'text-[#D61F26]',
            },
            {
              label: 'Saldo User Total',
              value: stats.totalUserLimitsDistributed.toLocaleString('id-ID'),
              color: 'text-[#0A0A0A]',
            },
            {
              label: 'Online / Total User',
              value: `${stats.onlineUsers} / ${stats.totalUsers}`,
              color: 'text-[#0F7B53]',
            },
            {
              label: 'Chat Belum Dibaca',
              value: String(stats.unreadAdminChats),
              color: stats.unreadAdminChats > 0 ? 'text-[#D61F26]' : 'text-[#0A0A0A]',
            },
          ].map((item) => (
            <div
              key={item.label}
              className="manga-panel p-4 flex flex-col justify-between gap-1.5"
            >
              <span className="font-mono text-[10px] font-bold text-[#52504A] uppercase">
                {item.label}
              </span>
              <span className={`font-mono text-2xl font-bold tabular-nums ${item.color}`}>
                {item.value}
              </span>
            </div>
          ))}
        </section>
      )}

      {/* Global API Key & Server Limit Card */}
      {stats && (
        <section className="manga-panel p-5 sm:p-6 space-y-5 bg-[#FFFFFF]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-[#0A0A0A] pb-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 font-display text-lg text-[#0A0A0A]">
                <KeyRound className="w-5 h-5 text-[#D61F26]" />
                <span>API Key Default Global &amp; TopUp Limit Server</span>
              </div>
              <p className="text-xs text-[#52504A] font-medium">
                Semua user yang mendaftar otomatis memakai 1 API Key ini (tanpa perlu generate sendiri). Jika key diganti di dashboard penyedia, perbarui di sini.
              </p>
            </div>

            <a
              href={stats.topupDashboardUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="manga-btn-crimson px-4 py-2.5 text-xs inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Coins className="w-4 h-4" />
              <span>TopUp Limit Server</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <form onSubmit={handleSaveGlobalConfig} className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 space-y-1">
              <label
                htmlFor="admin-global-key"
                className="font-mono text-[11px] font-bold text-[#0A0A0A] flex items-center justify-between"
              >
                <span>API KEY DEFAULT SERVER</span>
                <span
                  className={`px-1.5 py-0.5 text-[10px] border border-[#0A0A0A] ${
                    stats.globalKeyConfigured
                      ? 'bg-[#0F7B53] text-white'
                      : 'bg-[#ECEAE3] text-[#D61F26]'
                  }`}
                >
                  {stats.globalKeyConfigured ? 'AKTIF' : 'BELUM DISET'}
                </span>
              </label>
              <div className="relative">
                <input
                  id="admin-global-key"
                  type={showGlobalKey ? 'text' : 'password'}
                  value={globalKeyInput}
                  onChange={(e) => setGlobalKeyInput(e.target.value)}
                  placeholder="Tempel API Key aktif dari dashboard penyedia..."
                  className="manga-input w-full pl-3.5 pr-11 py-2.5 text-sm font-mono font-bold"
                />
                <button
                  type="button"
                  onClick={() => setShowGlobalKey((s) => !s)}
                  aria-label={showGlobalKey ? 'Sembunyikan API Key' : 'Lihat API Key'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#0A0A0A] cursor-pointer"
                >
                  {showGlobalKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="lg:col-span-2 space-y-1">
              <label
                htmlFor="admin-upstream-total"
                className="font-mono text-[11px] font-bold text-[#0A0A0A] block"
              >
                SET TOTAL LIMIT
              </label>
              <input
                id="admin-upstream-total"
                type="number"
                min={0}
                value={upstreamTotalInput}
                onChange={(e) => setUpstreamTotalInput(e.target.value)}
                className="manga-input w-full px-3 py-2.5 text-sm font-mono font-bold"
              />
            </div>

            <div className="lg:col-span-2 space-y-1">
              <label
                htmlFor="admin-add-upstream"
                className="font-mono text-[11px] font-bold text-[#0F7B53] block"
              >
                + TAMBAH LIMIT
              </label>
              <input
                id="admin-add-upstream"
                type="number"
                min={0}
                value={addUpstreamInput}
                onChange={(e) => setAddUpstreamInput(e.target.value)}
                placeholder="Mis: 5000"
                className="manga-input w-full px-3 py-2.5 text-sm font-mono font-bold"
              />
            </div>

            <div className="lg:col-span-2 space-y-1">
              <label
                htmlFor="admin-default-signup"
                className="font-mono text-[11px] font-bold text-[#0A0A0A] block"
              >
                LIMIT USER BARU
              </label>
              <input
                id="admin-default-signup"
                type="number"
                min={0}
                value={defaultSignupInput}
                onChange={(e) => setDefaultSignupInput(e.target.value)}
                className="manga-input w-full px-3 py-2.5 text-sm font-mono font-bold"
              />
            </div>

            <div className="lg:col-span-12 flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="submit"
                disabled={savingConfig}
                className="manga-btn-ink px-5 py-2.5 text-xs inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {savingConfig ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>Simpan Konfigurasi Global</span>
              </button>
              <button
                type="button"
                disabled={testingKey}
                onClick={handleTestGlobalKey}
                className="manga-btn-paper px-5 py-2.5 text-xs inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {testingKey ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[#0F7B53]" />
                )}
                <span>Tes Koneksi Key (Gratis)</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* User Management Table */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-display text-2xl text-[#0A0A0A]">
            <Users className="w-5 h-5 text-[#D61F26]" />
            <span>Daftar User Terdaftar ({filteredUsers.length})</span>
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
                  <th className="py-3 px-4 text-left font-bold">AUTH / SANDI</th>
                  <th className="py-3 px-4 text-left font-bold">SISA / DIPAKAI</th>
                  <th className="py-3 px-4 text-left font-bold">SALURAN</th>
                  <th className="py-3 px-4 text-right font-bold">AKSI ADMIN</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0A0A0A]/15 bg-[#FFFFFF]">
                {filteredUsers.map((u) => (
                  <tr key={u.email} className="hover:bg-[#FAF8F3]">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 border border-[#0A0A0A] ${
                            u.online ? 'bg-[#19C37D]' : 'bg-[#DCDAD2]'
                          }`}
                          title={u.online ? 'Sedang Online' : 'Offline'}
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
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 border border-[#0A0A0A] bg-[#ECEAE3] text-[#0A0A0A]">
                        {u.passwordStatus === 'protected'
                          ? 'Terenkripsi (scrypt)'
                          : u.passwordStatus === 'google'
                          ? 'Google OAuth'
                          : 'Belum Diset'}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-mono font-bold tabular-nums">
                      <span className="text-[#0F7B53]">
                        {u.isAdmin ? '∞' : u.limitBalance.toLocaleString('id-ID')}
                      </span>
                      <span className="text-[#9E9B93]"> / </span>
                      <span className="text-[#52504A]">
                        {u.totalLimitUsed.toLocaleString('id-ID')}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`font-mono text-[10px] font-bold px-2 py-0.5 border border-[#0A0A0A] ${
                          u.channelJoined
                            ? 'bg-[#0F7B53] text-white'
                            : 'bg-[#FDECEC] text-[#D61F26]'
                        }`}
                      >
                        {u.channelJoined ? 'BERGABUNG' : 'BELUM'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {!u.isAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              setLimitTarget(u);
                              setLimitMode('add');
                              setLimitAmount('500');
                              setLimitNote('');
                            }}
                            className="px-2.5 py-1.5 bg-[#0F7B53] text-white border-2 border-[#0A0A0A] font-mono text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Coins className="w-3 h-3" />
                            <span>+ Limit</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setNotifTarget(u.email);
                            setNotifType('topup');
                            setNotifTitle('Pembelian Limit Berhasil!');
                            setNotifBody(`Halo ${u.name}, pesanan limit Anda telah diproses oleh Admin.`);
                            setNotifOpen(true);
                          }}
                          className="px-2.5 py-1.5 bg-[#FFFFFF] text-[#0A0A0A] border-2 border-[#0A0A0A] font-mono text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-[#ECEAE3]"
                          title="Kirim Notifikasi"
                        >
                          <Bell className="w-3 h-3" />
                          <span>Notif</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenChatWithUser(u.email)}
                          className="px-2.5 py-1.5 bg-[#0A0A0A] text-white border-2 border-[#0A0A0A] font-mono text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          title="Buka Live Chat dengan User"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>Chat</span>
                        </button>
                        {!u.isAdmin && (
                          <button
                            type="button"
                            onClick={() => setDeleteTargetEmail(u.email)}
                            className="p-1.5 bg-[#FFFFFF] text-[#D61F26] border-2 border-[#0A0A0A] hover:bg-[#D61F26] hover:text-white cursor-pointer"
                            title="Hapus Akun User"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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

      {/* Add/Set User Limit Modal */}
      {limitTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#0A0A0A]/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLimitTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md manga-panel bg-[#FAF8F3] overflow-hidden"
          >
            <div className="bg-[#0A0A0A] text-white px-5 py-3.5 flex items-center justify-between">
              <div className="font-display text-base">Atur Limit · {limitTarget.name}</div>
              <button
                type="button"
                onClick={() => setLimitTarget(null)}
                className="p-1 text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveUserLimit} className="p-5 space-y-4">
              <div className="font-mono text-xs text-[#52504A] bg-white border-2 border-[#0A0A0A] p-3">
                <div>{limitTarget.email}</div>
                <div className="font-bold text-[#0F7B53] mt-1">
                  Sisa sekarang: {limitTarget.limitBalance.toLocaleString('id-ID')} Limit
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setLimitMode('add')}
                  className={`py-2 text-xs font-bold border-2 border-[#0A0A0A] cursor-pointer ${
                    limitMode === 'add' ? 'bg-[#0F7B53] text-white' : 'bg-white text-[#0A0A0A]'
                  }`}
                >
                  Tambah (+ Limit)
                </button>
                <button
                  type="button"
                  onClick={() => setLimitMode('set')}
                  className={`py-2 text-xs font-bold border-2 border-[#0A0A0A] cursor-pointer ${
                    limitMode === 'set' ? 'bg-[#0A0A0A] text-white' : 'bg-white text-[#0A0A0A]'
                  }`}
                >
                  Set Saldo Pasti
                </button>
              </div>
              <div className="space-y-1">
                <label className="font-mono text-[11px] font-bold text-[#0A0A0A] block">
                  JUMLAH LIMIT
                </label>
                <input
                  type="number"
                  min={0}
                  value={limitAmount}
                  onChange={(e) => setLimitAmount(e.target.value)}
                  className="manga-input w-full px-3 py-2 text-sm font-mono font-bold"
                />
              </div>
              <div className="space-y-1">
                <label className="font-mono text-[11px] font-bold text-[#0A0A0A] block">
                  CATATAN NOTIFIKASI (OTOMATIS DIKIRIM)
                </label>
                <input
                  type="text"
                  value={limitNote}
                  onChange={(e) => setLimitNote(e.target.value)}
                  placeholder="Mis: Terima kasih telah membeli paket Pro!"
                  className="manga-input w-full px-3 py-2 text-xs font-medium"
                />
              </div>
              <button
                type="submit"
                disabled={savingLimit}
                className="w-full manga-btn-crimson py-2.5 text-xs inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {savingLimit ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>Simpan &amp; Kirim Notifikasi User</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Send Custom Notification Modal */}
      {notifOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0A0A0A]/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setNotifOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md manga-panel bg-[#FAF8F3] overflow-hidden"
          >
            <div className="bg-[#0A0A0A] text-white px-5 py-3.5 flex items-center justify-between">
              <div className="font-display text-base">
                {notifTarget === 'all' ? 'Broadcast Semua User' : `Kirim Notifikasi`}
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
                Target: <span className="text-[#0A0A0A]">{notifTarget === 'all' ? 'Semua User Terdaftar' : notifTarget}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setNotifType('topup')}
                  className={`py-1.5 text-xs font-bold border-2 border-[#0A0A0A] cursor-pointer ${
                    notifType === 'topup' ? 'bg-[#0F7B53] text-white' : 'bg-white text-[#0A0A0A]'
                  }`}
                >
                  Notif Pembelian
                </button>
                <button
                  type="button"
                  onClick={() => setNotifType('system')}
                  className={`py-1.5 text-xs font-bold border-2 border-[#0A0A0A] cursor-pointer ${
                    notifType === 'system' ? 'bg-[#0A0A0A] text-white' : 'bg-white text-[#0A0A0A]'
                  }`}
                >
                  Pengumuman
                </button>
              </div>
              <input
                type="text"
                required
                value={notifTitle}
                onChange={(e) => setNotifTitle(e.target.value)}
                placeholder="Judul notifikasi..."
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
          </div>
        </div>
      )}

      {/* Confirm Delete User Modal */}
      {deleteTargetEmail && (
        <div
          className="fixed inset-0 z-50 bg-[#0A0A0A]/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setDeleteTargetEmail(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm manga-panel bg-[#FAF8F3] p-5 space-y-4"
          >
            <div className="font-display text-lg text-[#D61F26]">Hapus Akun Permanen?</div>
            <p className="text-xs text-[#35332E] leading-relaxed">
              Akun <strong>{deleteTargetEmail}</strong> beserta seluruh saldo limit dan key bot-nya akan dihapus permanen.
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
          </div>
        </div>
      )}
    </div>
  );
}

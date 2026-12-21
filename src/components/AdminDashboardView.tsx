import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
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
import { NEXA_DASHBOARD_URL } from '../data/toolsCatalog';
import { UpdateCheckerBar } from './UpdateCheckerBar';

interface AdminStats {
  totalUsers: number;
  onlineUsers: number;
  unreadAdminChats: number;
  unreadAdminNotifs: number;
}

interface AdminUserRow {
  id: string;
  email: string;
  name: string;
  provider: 'email-otp' | 'google';
  isAdmin: boolean;
  passwordStatus: 'protected' | 'google' | 'unset';
  totalRequests: number;
  channelJoined: boolean;
  online: boolean;
  createdAt: string;
}

interface NexaConfigState {
  configured: boolean;
  maskedKey: string;
  source: 'database' | 'env' | 'none';
  dashboardUrl: string;
  lastSyncAt: string | null;
  totalEndpoints: number;
  totalNeedKey: number;
  totalSnippets: number;
}

interface AdminDashboardViewProps {
  authHeader: string;
  onOpenChatWithUser: (email: string) => void;
  onCatalogUpdated?: () => void;
}

export function AdminDashboardView({
  authHeader,
  onOpenChatWithUser,
  onCatalogUpdated,
}: AdminDashboardViewProps) {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [userSearch, setUserSearch] = useState('');

  // One-Path NexaDev API Key Config
  const [nexaConfig, setNexaConfig] = useState<NexaConfigState | null>(null);
  const [nexaKeyInput, setNexaKeyInput] = useState('');
  const [showNexaKey, setShowNexaKey] = useState(false);
  const [savingKey, setSavingKey] = useState(false);

  // Notification Modal
  const [notifTarget, setNotifTarget] = useState<string>('all');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [sendingNotif, setSendingNotif] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  // Delete Confirm Modal
  const [deleteTargetEmail, setDeleteTargetEmail] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const buildHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { 'X-Requested-With': 'GalaxyHub' };
    if (authHeader) h.Authorization = authHeader;
    return h;
  }, [authHeader]);

  const loadNexaConfig = useCallback(async () => {
    try {
      const resp = await fetch('/api/admin/nexa-config', {
        credentials: 'same-origin',
        headers: buildHeaders(),
      });
      if (!resp.ok) return;
      const data = await resp.json();
      if (data?.ok) {
        setNexaConfig(data as NexaConfigState);
      }
    } catch {
      // Ignore transient error
    }
  }, [buildHeaders]);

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
    loadNexaConfig();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadOverview(true);
      }
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [loadOverview, loadNexaConfig]);

  const handleSaveNexaKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingKey(true);
    setBanner(null);
    try {
      const resp = await fetch('/api/admin/nexa-config', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          ...buildHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ apiKey: nexaKeyInput.trim() }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        setBanner({ type: 'err', text: data.error || 'Gagal menyimpan API Key NexaDev.' });
        return;
      }
      setBanner({ type: 'ok', text: data.message || 'API Key NexaDev berhasil disimpan.' });
      setNexaKeyInput('');
      await loadNexaConfig();
      onCatalogUpdated?.();
    } catch {
      setBanner({ type: 'err', text: 'Gagal terhubung ke server saat menyimpan API Key.' });
    } finally {
      setSavingKey(false);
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

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-[3px] border-[#0A0A0A] pb-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 manga-stamp px-2.5 py-0.5 text-[10px]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>PANEL PEMILIK · GALAXYHUB</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl text-[#0A0A0A]">
            Manajemen User, Key &amp; Update
          </h1>
          <p className="text-sm text-[#52504A] font-medium max-w-2xl">
            Hubungkan API Key satu jalur NexaDev (/home), cek update otomatis 2 sumber, kelola user, dan kirim broadcast notifikasi.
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
            onClick={() => {
              loadOverview(true);
              loadNexaConfig();
            }}
            className="manga-btn-paper px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Segarkan</span>
          </button>
        </div>
      </div>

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

      {/* Real-time 2-Source Update Checker */}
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
      <section className="manga-panel-ink p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold text-[#FF6B6B]">
              <KeyRound className="w-4 h-4" />
              <span>KONEKSI 1 JALUR · NEXADEV API KEY</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl text-[#FAF8F3]">
              Hubungkan api.nexadev.my.id/home
            </h2>
            <p className="text-xs text-[#DCDAD2] leading-relaxed max-w-2xl">
              API Key disimpan aman di server/database (tidak pernah ditampilkan ke user biasa) dan otomatis dikirim ke seluruh{' '}
              <strong className="text-white">{nexaConfig?.totalNeedKey ?? 20} endpoint ber-key</strong>.
            </p>
          </div>
          <a
            href={NEXA_DASHBOARD_URL}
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
              nexaConfig?.configured ? 'bg-[#0F7B53] text-white' : 'bg-[#D61F26] text-white'
            }`}
          >
            {nexaConfig?.configured ? 'STATUS: TERHUBUNG' : 'STATUS: BELUM DIHUBUNGKAN'}
          </span>
          {nexaConfig?.maskedKey && (
            <span className="px-2.5 py-1 bg-white/10 border border-white/25 text-[#FAF8F3]">
              Key: {nexaConfig.maskedKey}
            </span>
          )}
          <span className="text-[#DCDAD2]">
            Sumber: {nexaConfig?.source === 'database' ? 'Database Server' : nexaConfig?.source === 'env' ? 'Env NEXA_API_KEY' : 'Belum diatur'}
          </span>
        </div>

        <form onSubmit={handleSaveNexaKey} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <input
              type={showNexaKey ? 'text' : 'password'}
              value={nexaKeyInput}
              onChange={(e) => setNexaKeyInput(e.target.value)}
              placeholder="Tempel API Key baru dari api.nexadev.my.id/home..."
              className="w-full pl-3.5 pr-11 py-2.5 bg-[#1A1A1A] text-white border-2 border-white/40 focus:border-[#FF6B6B] focus:outline-none font-mono text-xs"
            />
            <button
              type="button"
              onClick={() => setShowNexaKey((s) => !s)}
              aria-label={showNexaKey ? 'Sembunyikan key' : 'Lihat key'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-white/70 hover:text-white cursor-pointer"
            >
              {showNexaKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <button
            type="submit"
            disabled={savingKey}
            className="manga-btn-crimson px-5 py-2.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {savingKey ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{nexaKeyInput.trim() ? 'Simpan API Key' : 'Reset ke .env'}</span>
          </button>
        </form>
      </section>

      {/* Clean KPI Strip */}
      {stats && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total User Terdaftar', value: String(stats.totalUsers), color: 'text-[#0A0A0A]' },
            { label: 'User Online Sekarang', value: String(stats.onlineUsers), color: 'text-[#0F7B53]' },
            {
              label: 'Chat Belum Dibaca',
              value: String(stats.unreadAdminChats),
              color: stats.unreadAdminChats > 0 ? 'text-[#D61F26]' : 'text-[#0A0A0A]',
            },
            {
              label: 'Total Endpoint / Snippet',
              value: `${nexaConfig?.totalEndpoints ?? 145}/${nexaConfig?.totalSnippets ?? 28}`,
              color: 'text-[#0A0A0A]',
            },
          ].map((item) => (
            <div key={item.label} className="manga-panel p-5 flex flex-col justify-between gap-1.5">
              <span className="font-mono text-[11px] font-bold text-[#52504A]">{item.label}</span>
              <span className={`font-mono text-2xl sm:text-3xl font-bold tabular-nums ${item.color}`}>
                {item.value}
              </span>
            </div>
          ))}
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
                  <th className="py-3 px-4 text-left font-bold">TOTAL REQUEST</th>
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
                    <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-[#35332E]">
                      {u.passwordStatus === 'protected'
                        ? 'Terenkripsi (scrypt)'
                        : u.passwordStatus === 'google'
                        ? 'Google OAuth'
                        : 'Belum Diset'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-mono font-bold tabular-nums text-[#0A0A0A]">
                      {u.totalRequests.toLocaleString('id-ID')}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] font-bold">
                      <span className={u.channelJoined ? 'text-[#0F7B53]' : 'text-[#D61F26]'}>
                        {u.channelJoined ? 'Bergabung' : 'Belum'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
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

      {/* Send Notification Modal */}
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
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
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
              Akun <strong>{deleteTargetEmail}</strong> beserta seluruh datanya akan dihapus permanen.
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

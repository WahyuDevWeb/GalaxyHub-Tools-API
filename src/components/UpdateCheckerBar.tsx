import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  DownloadCloud,
  ExternalLink,
  Loader2,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { NEXA_API_BASE, NEXA_CODE_BASE } from '../data/toolsCatalog';

interface UpdateDiff {
  newEndpoints: Array<{ id: string; name: string; path: string; folder: string; needKey: boolean; reason?: string }>;
  updatedEndpoints: Array<{ id: string; name: string; path: string; folder: string; reason?: string }>;
  newSnippets: Array<{ slug: string; title: string; category: string; reason?: string }>;
  updatedSnippets: Array<{ slug: string; title: string; category: string; reason?: string }>;
}

interface CheckResult {
  ok: boolean;
  hasUpdates: boolean;
  checkedAt: string;
  lastSyncAt: string | null;
  totals: {
    localEndpoints: number;
    remoteEndpoints: number;
    localSnippets: number;
    remoteSnippets: number;
  };
  diff: UpdateDiff;
}

interface UpdateCheckerBarProps {
  authHeader: string;
  isAdmin: boolean;
  lastSyncAt?: string | null;
  onUpdated?: () => void;
  compact?: boolean;
}

export function UpdateCheckerBar({
  authHeader,
  isAdmin,
  lastSyncAt,
  onUpdated,
  compact = false,
}: UpdateCheckerBarProps) {
  const [checking, setChecking] = useState(false);
  const [applying, setApplying] = useState(false);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [appliedMsg, setAppliedMsg] = useState('');
  const [error, setError] = useState('');

  const buildHeaders = (): Record<string, string> => {
    const h: Record<string, string> = { 'X-Requested-With': 'GalaxyHub' };
    if (authHeader) h.Authorization = authHeader;
    return h;
  };

  const handleCheck = async () => {
    setChecking(true);
    setError('');
    setAppliedMsg('');
    try {
      const resp = await fetch('/api/updates/check', {
        credentials: 'same-origin',
        headers: buildHeaders(),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        setError(data.error || 'Gagal memeriksa pembaruan dari NexaDev.');
        return;
      }
      setResult(data as CheckResult);
    } catch {
      setError('Gagal terhubung ke server pemeriksa update.');
    } finally {
      setChecking(false);
    }
  };

  const handleApply = async () => {
    setApplying(true);
    setError('');
    setAppliedMsg('');
    try {
      const resp = await fetch('/api/updates/apply', {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildHeaders(),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        setError(data.error || 'Gagal menerapkan pembaruan otomatis.');
        return;
      }
      const namesList = Array.isArray(data.appliedNames) && data.appliedNames.length > 0
        ? ` (${data.appliedNames.slice(0, 6).join(', ')}${data.appliedNames.length > 6 ? `, +${data.appliedNames.length - 6} lainnya` : ''})`
        : '';
      setAppliedMsg(
        `Update selesai! +${data.addedEndpoints} endpoint baru, ${data.updatedEndpoints} diperbarui, +${data.addedSnippets} snippet baru, ${data.updatedSnippets} diperbarui${namesList}. Seluruh website sudah otomatis diperbarui.`
      );
      setResult(null);
      onUpdated?.();
    } catch {
      setError('Gagal menerapkan update ke server.');
    } finally {
      setApplying(false);
    }
  };

  const formatTime = (iso?: string | null) => {
    if (!iso) return 'Belum pernah';
    try {
      return new Date(iso).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  const totalChanges = result
    ? result.diff.newEndpoints.length +
      result.diff.updatedEndpoints.length +
      result.diff.newSnippets.length +
      result.diff.updatedSnippets.length
    : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ type: 'spring', stiffness: 320, damping: 26 }}
      className={`manga-panel bg-[#FFFFFF] ${compact ? 'p-4' : 'p-5'} space-y-3`}
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="manga-stamp px-2 py-0.5 text-[10px]">SYNC REAL-TIME</span>
            <span className="font-display text-sm sm:text-base text-[#0A0A0A]">
              Cek Update 2 Sumber NexaDev
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-[#52504A]">
            <a
              href={NEXA_API_BASE}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-[#D61F26] underline underline-offset-2"
            >
              <span>api.nexadev.my.id</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <span aria-hidden="true">+</span>
            <a
              href={`${NEXA_CODE_BASE}/?view=snippets`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-[#D61F26] underline underline-offset-2"
            >
              <span>code.nexadev.my.id/?view=snippets</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <span className="text-[#7A7770]">
              · Sinkron terakhir: {formatTime(result?.lastSyncAt ?? lastSyncAt)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={handleCheck}
            disabled={checking || applying}
            className="manga-btn-ink px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {checking ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>{checking ? 'Mengecek...' : 'Cek Update'}</span>
          </motion.button>

          {result?.hasUpdates && isAdmin && (
            <motion.button
              type="button"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleApply}
              disabled={applying}
              className="manga-btn-crimson px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {applying ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <DownloadCloud className="w-3.5 h-3.5" />
              )}
              <span>{applying ? 'Mengupdate...' : `Update Sekarang (${totalChanges})`}</span>
            </motion.button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            role="alert"
            className="border-2 border-[#0A0A0A] bg-[#D61F26] text-white px-3.5 py-2.5 text-xs font-bold flex items-center justify-between gap-2"
          >
            <span>{error}</span>
            <button type="button" onClick={() => setError('')} className="cursor-pointer shrink-0 manga-tap">
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {appliedMsg && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            role="status"
            className="border-2 border-[#0A0A0A] bg-[#0F7B53] text-white px-3.5 py-2.5 text-xs font-bold flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{appliedMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ type: 'spring', stiffness: 340, damping: 26 }}
            className={`border-2 border-[#0A0A0A] p-4 space-y-3 ${
              result.hasUpdates ? 'bg-[#FFF9E6]' : 'bg-[#E9F7F1]'
            }`}
          >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 font-display text-sm text-[#0A0A0A]">
              {result.hasUpdates ? (
                <>
                  <Sparkles className="w-4 h-4 text-[#D61F26]" />
                  <span>Ditemukan {totalChanges} Pembaruan Baru!</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 text-[#0F7B53]" />
                  <span>Semua Sudah Versi Terbaru</span>
                </>
              )}
            </div>
            <span className="font-mono text-[11px] font-bold text-[#35332E]">
              API {result.totals.localEndpoints}/{result.totals.remoteEndpoints} · Snippet{' '}
              {result.totals.localSnippets}/{result.totals.remoteSnippets}
            </span>
          </div>

          {result.hasUpdates ? (
            <div className="space-y-2 text-xs">
              <div className="flex flex-wrap gap-2 font-mono text-[11px] font-bold">
                {result.diff.newEndpoints.length > 0 && (
                  <span className="px-2 py-0.5 bg-[#D61F26] text-white border border-[#0A0A0A]">
                    +{result.diff.newEndpoints.length} Endpoint Baru
                  </span>
                )}
                {result.diff.updatedEndpoints.length > 0 && (
                  <span className="px-2 py-0.5 bg-[#0A0A0A] text-white border border-[#0A0A0A]">
                    {result.diff.updatedEndpoints.length} Endpoint Diperbarui
                  </span>
                )}
                {result.diff.newSnippets.length > 0 && (
                  <span className="px-2 py-0.5 bg-[#1D9BF0] text-white border border-[#0A0A0A]">
                    +{result.diff.newSnippets.length} Snippet Baru
                  </span>
                )}
                {result.diff.updatedSnippets.length > 0 && (
                  <span className="px-2 py-0.5 bg-[#FFFFFF] text-[#0A0A0A] border border-[#0A0A0A]">
                    {result.diff.updatedSnippets.length} Snippet Diperbarui
                  </span>
                )}
              </div>

              <div className="max-h-44 overflow-y-auto bg-[#FFFFFF] border-2 border-[#0A0A0A] divide-y divide-[#0A0A0A]/15">
                {result.diff.newEndpoints.map((ep) => (
                  <div key={`ne-${ep.id}`} className="px-3 py-1.5 flex items-center justify-between gap-2 font-mono text-[11px]">
                    <span className="font-bold text-[#0A0A0A] truncate">
                      [API BARU] {ep.name} ({ep.folder})
                    </span>
                    <span className="text-[#52504A] shrink-0">{ep.path}</span>
                  </div>
                ))}
                {result.diff.updatedEndpoints.map((ep) => (
                  <div key={`ue-${ep.id}`} className="px-3 py-1.5 flex items-center justify-between gap-2 font-mono text-[11px]">
                    <span className="font-bold text-[#0A0A0A] truncate">
                      [FIX/UPDATE API] {ep.name}
                      {ep.reason ? ` · ${ep.reason}` : ''}
                    </span>
                    <span className="text-[#52504A] shrink-0">{ep.path}</span>
                  </div>
                ))}
                {result.diff.newSnippets.map((s) => (
                  <div key={`ns-${s.slug}`} className="px-3 py-1.5 flex items-center justify-between gap-2 font-mono text-[11px]">
                    <span className="font-bold text-[#1D9BF0] truncate">
                      [SNIPPET BARU] {s.title}
                    </span>
                    <span className="text-[#52504A] shrink-0">{s.category}</span>
                  </div>
                ))}
                {result.diff.updatedSnippets.map((s) => (
                  <div key={`us-${s.slug}`} className="px-3 py-1.5 flex items-center justify-between gap-2 font-mono text-[11px]">
                    <span className="font-bold text-[#D61F26] truncate">
                      [FIX/UPDATE KODE] {s.title}
                      {s.reason ? ` · ${s.reason}` : ''}
                    </span>
                    <span className="text-[#52504A] shrink-0">{s.category}</span>
                  </div>
                ))}
              </div>

              {!isAdmin && (
                <p className="text-[11px] text-[#52504A] font-medium">
                  Hanya Admin/Owner yang dapat menekan tombol Update Sekarang untuk menyimpan pembaruan ke seluruh website.
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-[#0F7B53] font-medium">
              Seluruh endpoint di api.nexadev.my.id dan snippet di code.nexadev.my.id/?view=snippets sudah terpasang lengkap di website Anda.
            </p>
          )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

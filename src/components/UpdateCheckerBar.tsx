import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  CheckCircle2,
  Copy,
  DownloadCloud,
  ExternalLink,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { NEXA_API_BASE } from '../data/toolsCatalog';
import { AutoDismissAlert } from './AutoDismissAlert';

interface UpdateDiff {
  newEndpoints: Array<{
    id: string;
    name: string;
    method?: string;
    path: string;
    folder: string;
    needKey: boolean;
    reason?: string;
    params?: Array<{ name: string; type: string; required: boolean }>;
  }>;
  updatedEndpoints: Array<{
    id: string;
    name: string;
    method?: string;
    path: string;
    folder: string;
    reason?: string;
    changes?: string[];
  }>;
  removedEndpoints?: Array<{
    id: string;
    name: string;
    method?: string;
    path: string;
    folder: string;
  }>;
  newFolders?: string[];
  removedFolders?: string[];
}

interface CheckResult {
  ok: boolean;
  hasUpdates: boolean;
  checkedAt: string;
  lastSyncAt: string | null;
  localHash?: string;
  remoteHash?: string;
  sources?: {
    api: string;
    builtinOk?: boolean;
    customOk?: boolean;
    builtinCount?: number;
    customCount?: number;
  };
  totals: {
    localEndpoints: number;
    remoteEndpoints: number;
  };
  diff: UpdateDiff;
  reportText?: string;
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
  const [copying, setCopying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [applying, setApplying] = useState(false);
  const [hasManualCheck, setHasManualCheck] = useState(false);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [appliedMsg, setAppliedMsg] = useState('');
  const [error, setError] = useState('');
  const inFlightRef = useRef(false);
  const authHeaderRef = useRef(authHeader);
  authHeaderRef.current = authHeader;

  const buildHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { 'X-Requested-With': 'GalaxyHub' };
    if (authHeaderRef.current) h.Authorization = authHeaderRef.current;
    return h;
  }, []);

  const runCheck = useCallback(
    async (silent = false): Promise<CheckResult | null> => {
      if (inFlightRef.current) return null;
      inFlightRef.current = true;
      if (!silent) {
        setChecking(true);
        setError('');
        setAppliedMsg('');
      }
      try {
        const resp = await fetch('/api/updates/check', {
          cache: 'no-store',
          credentials: 'same-origin',
          headers: buildHeaders(),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data.ok) {
          if (!silent) {
            setError(data.error || 'Gagal memeriksa pembaruan dari api.nexadev.my.id.');
          }
          return null;
        }
        const typed = data as CheckResult;
        setResult(typed);
        return typed;
      } catch {
        if (!silent) {
          setError('Gagal terhubung ke server pemeriksa update.');
        }
        return null;
      } finally {
        inFlightRef.current = false;
        if (!silent) setChecking(false);
      }
    },
    [buildHeaders]
  );

  // Real-time automatic polling runs every 60s after user initiates Cek Update
  useEffect(() => {
    if (!isAdmin || !hasManualCheck) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        runCheck(true);
      }
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [isAdmin, hasManualCheck, runCheck]);

  const handleCheck = () => {
    setHasManualCheck(true);
    runCheck(false);
  };

  const writeClipboardText = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fallback below
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'true');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  };

  const buildFallbackReport = (r: CheckResult): string => {
    const removed = r.diff.removedEndpoints || [];
    const lines = [
      'LAPORAN CEK UPDATE GALAXYHUB (api.nexadev.my.id)',
      `Waktu Cek : ${new Date(r.checkedAt).toLocaleString('id-ID')}`,
      `Endpoint  : Lokal ${r.totals.localEndpoints} -> Remote ${r.totals.remoteEndpoints}`,
      `Status    : ${r.hasUpdates ? 'ADA PERUBAHAN TERDETEKSI' : '100% SINKRON / VERSI TERBARU'}`,
    ];
    if (r.diff.newEndpoints.length > 0) {
      lines.push('', `[+] ENDPOINT BARU (${r.diff.newEndpoints.length}):`);
      r.diff.newEndpoints.forEach((ep) => {
        lines.push(`- ${ep.method || 'GET'} ${ep.path} | ${ep.name} [${ep.folder}]`);
      });
    }
    if (r.diff.updatedEndpoints.length > 0) {
      lines.push('', `[~] ENDPOINT DIPERBARUI (${r.diff.updatedEndpoints.length}):`);
      r.diff.updatedEndpoints.forEach((ep) => {
        lines.push(`- ${ep.method || 'GET'} ${ep.path} | ${ep.name}: ${ep.reason || 'Diperbarui'}`);
      });
    }
    if (removed.length > 0) {
      lines.push('', `[-] ENDPOINT DIHAPUS (${removed.length}):`);
      removed.forEach((ep) => {
        lines.push(`- ${ep.method || 'GET'} ${ep.path} | ${ep.name} [${ep.folder}]`);
      });
    }
    return lines.join('\n');
  };

  const handleCopyUpdate = async () => {
    setCopying(true);
    setError('');
    try {
      const latest = result ?? (await runCheck(false));
      if (!latest) return;
      const report = latest.reportText || buildFallbackReport(latest);
      const ok = await writeClipboardText(report);
      if (!ok) {
        setError('Browser memblokir akses clipboard. Coba salin manual dari kotak rincian.');
        return;
      }
      setCopied(true);
      setAppliedMsg('Laporan update berhasil disalin! Silakan tempel untuk update project GitHub.');
      window.setTimeout(() => setCopied(false), 2000);
    } finally {
      setCopying(false);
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
      const namesList =
        Array.isArray(data.appliedNames) && data.appliedNames.length > 0
          ? ` (${data.appliedNames.slice(0, 6).join(', ')}${data.appliedNames.length > 6 ? `, +${data.appliedNames.length - 6} lainnya` : ''})`
          : '';
      const remTxt = data.removedEndpoints ? `, -${data.removedEndpoints} dihapus` : '';
      setAppliedMsg(
        `Update selesai! +${data.addedEndpoints} baru, ${data.updatedEndpoints} diperbarui${remTxt}${namesList}. Seluruh website sudah otomatis tersinkron.`
      );
      setResult(null);
      onUpdated?.();
      window.setTimeout(() => runCheck(true), 400);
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

  const removedEndpoints = result?.diff.removedEndpoints || [];
  const totalChanges = result
    ? result.diff.newEndpoints.length +
      result.diff.updatedEndpoints.length +
      removedEndpoints.length
    : 0;
  const hashMismatch = Boolean(
    result?.localHash && result?.remoteHash && result.localHash !== result.remoteHash
  );

  return (
    <motion.div
      initial={{ opacity: 0.92, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className={`manga-panel bg-[#FFFFFF] ${compact ? 'p-4' : 'p-5'} space-y-3`}
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="manga-stamp px-2 py-0.5 text-[10px]">SYNC REAL-TIME</span>
            <span className="font-display text-sm sm:text-base text-[#0A0A0A]">
              Cek Update REST API NexaDev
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
            <span className="text-[#7A7770]">
              · Sinkron terakhir: {formatTime(result?.lastSyncAt ?? lastSyncAt)}
            </span>
            {result?.remoteHash && (
              <span
                className={`font-bold ${hashMismatch ? 'text-[#D61F26]' : 'text-[#0F7B53]'}`}
                title={`Lokal: ${result.localHash} | Remote: ${result.remoteHash}`}
              >
                · Hash: {result.remoteHash}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={handleCheck}
            disabled={checking || applying || copying}
            className="manga-btn-ink px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {checking ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>{checking ? 'Mengecek...' : 'Cek Update'}</span>
          </motion.button>

          {hasManualCheck && result?.hasUpdates && (
            <motion.button
              type="button"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleCopyUpdate}
              disabled={checking || applying || copying}
              className="manga-btn-paper px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {copying ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : copied ? (
                <Check className="w-3.5 h-3.5 text-[#0F7B53]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? 'Tersalin!' : 'Salin Update'}</span>
            </motion.button>
          )}

          {hasManualCheck && result?.hasUpdates && isAdmin && (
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
              <span>
                {applying
                  ? 'Mengupdate...'
                  : `Update Sekarang${totalChanges > 0 ? ` (${totalChanges})` : ''}`}
              </span>
            </motion.button>
          )}
        </div>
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
        show={Boolean(appliedMsg)}
        messageKey={appliedMsg}
        variant="ok"
        durationMs={5500}
        onDismiss={() => setAppliedMsg('')}
      >
        {appliedMsg}
      </AutoDismissAlert>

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
                    <span>
                      {totalChanges > 0
                        ? `Ditemukan ${totalChanges} Perubahan Terdeteksi!`
                        : 'Perbedaan Hash / Metadata Terdeteksi!'}
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-[#0F7B53]" />
                    <span>Semua Sudah Versi Terbaru (100% Identik)</span>
                  </>
                )}
              </div>
              <span className="font-mono text-[11px] font-bold text-[#35332E]">
                API {result.totals.localEndpoints}/{result.totals.remoteEndpoints}
              </span>
            </div>

            {result.sources && (!result.sources.builtinOk || !result.sources.customOk) && (
              <div className="px-3 py-1.5 bg-[#FFD166] border border-[#0A0A0A] font-mono text-[11px] font-bold text-[#0A0A0A]">
                Sebagian sumber sementara tidak merespons (builtin:{' '}
                {result.sources.builtinOk ? 'OK' : 'gagal'}, custom:{' '}
                {result.sources.customOk ? 'OK' : 'gagal'}). Penghapusan endpoint ditahan agar aman.
              </div>
            )}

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
                      ~{result.diff.updatedEndpoints.length} Diperbarui
                    </span>
                  )}
                  {removedEndpoints.length > 0 && (
                    <span className="px-2 py-0.5 bg-[#FAF8F3] text-[#D61F26] border border-[#D61F26]">
                      -{removedEndpoints.length} Dihapus
                    </span>
                  )}
                </div>

                <div className="max-h-56 overflow-y-auto bg-[#FFFFFF] border-2 border-[#0A0A0A] divide-y divide-[#0A0A0A]/15">
                  {result.diff.newEndpoints.map((ep) => (
                    <div
                      key={`ne-${ep.id}`}
                      className="px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 font-mono text-[11px]"
                    >
                      <span className="font-bold text-[#0F7B53] break-words">
                        [BARU] {ep.name} ({ep.folder})
                      </span>
                      <span className="text-[#52504A] break-all">
                        {ep.method || 'GET'} {ep.path}
                      </span>
                    </div>
                  ))}
                  {result.diff.updatedEndpoints.map((ep) => (
                    <div key={`ue-${ep.id}`} className="px-3 py-2 space-y-1 font-mono text-[11px]">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <span className="font-bold text-[#0A0A0A] break-words">
                          [UPDATE] {ep.name} ({ep.folder})
                        </span>
                        <span className="text-[#52504A] break-all">
                          {ep.method || 'GET'} {ep.path}
                        </span>
                      </div>
                      {Array.isArray(ep.changes) && ep.changes.length > 0 ? (
                        <ul className="pl-3 space-y-0.5 text-[10px] text-[#35332E]">
                          {ep.changes.map((c, idx) => (
                            <li key={idx} className="break-words">
                              • {c}
                            </li>
                          ))}
                        </ul>
                      ) : ep.reason ? (
                        <div className="text-[10px] text-[#35332E] break-words">{ep.reason}</div>
                      ) : null}
                    </div>
                  ))}
                  {removedEndpoints.map((ep) => (
                    <div
                      key={`re-${ep.id}`}
                      className="px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 font-mono text-[11px]"
                    >
                      <span className="font-bold text-[#D61F26] break-words">
                        [HAPUS] {ep.name} ({ep.folder})
                      </span>
                      <span className="text-[#52504A] break-all">
                        {ep.method || 'GET'} {ep.path}
                      </span>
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
                Seluruh {result.totals.remoteEndpoints} endpoint di api.nexadev.my.id identik hingga detail field &amp; parameter terakhir (Hash: {result.localHash}).
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

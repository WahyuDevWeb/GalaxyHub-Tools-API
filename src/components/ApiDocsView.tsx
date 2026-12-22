import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  Play,
  RefreshCw,
  ShieldAlert,
  Square,
} from 'lucide-react';
import { type ToolDef } from '../data/toolsCatalog';
import { auth } from '../firebase';

interface ApiDocsViewProps {
  apiKey: string;
  authHeader: string;
  tools: ToolDef[];
  isAdmin?: boolean;
  globalKeyReady?: boolean;
  limitBalance?: number;
  upstreamLimitRemaining?: number | null;
  upstreamLimitTotal?: number | null;
  onRegenerateKey: () => void;
  onOpenTool: (tool: ToolDef) => void;
  onOpenTopUp?: () => void;
}

type CheckState = 'idle' | 'checking' | 'ok' | 'limit' | 'error';

interface EndpointCheckResult {
  state: CheckState;
  latencyMs?: number;
  httpStatus?: number;
  upstreamStatus?: number;
  errorCode?: string;
  sentParams?: string;
  checkedAt?: string;
  category?: string;
  message?: string;
}

function classifyError(httpStatus?: number, rawMessage?: string): string {
  const msg = (rawMessage || '').toLowerCase();
  if (httpStatus === 429 || msg.includes('rate limit') || msg.includes('terlalu banyak')) {
    return 'Rate Limit (429)';
  }
  if (
    httpStatus === 401 ||
    httpStatus === 403 ||
    msg.includes('api key') ||
    msg.includes('apikey') ||
    msg.includes('belum dihubungkan') ||
    msg.includes('unauthorized')
  ) {
    return 'API Key Server';
  }
  if (
    msg.includes('timeout') ||
    msg.includes('aborted') ||
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    msg.includes('econn')
  ) {
    return 'Timeout / Koneksi';
  }
  if (httpStatus && httpStatus >= 500) {
    return `Server Upstream (${httpStatus})`;
  }
  if (httpStatus && httpStatus >= 400) {
    return `Parameter / Rute (${httpStatus})`;
  }
  return 'Gangguan Endpoint';
}

export function ApiDocsView({
  apiKey,
  authHeader,
  tools,
  isAdmin = false,
  globalKeyReady = false,
  limitBalance = 0,
  upstreamLimitRemaining = null,
  upstreamLimitTotal = null,
  onRegenerateKey,
  onOpenTool,
  onOpenTopUp,
}: ApiDocsViewProps) {
  const [copied, setCopied] = useState(false);
  const [copiedErrorLog, setCopiedErrorLog] = useState(false);
  const [filterMode, setFilterMode] = useState<'all' | 'free' | 'key'>('all');
  const [results, setResults] = useState<Record<string, EndpointCheckResult>>({});
  const [isCheckingAll, setIsCheckingAll] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [summaryBanner, setSummaryBanner] = useState<{
    checkedAt: string;
    total: number;
    ok: number;
    limit: number;
    error: number;
    elapsedSec: string;
    aborted: boolean;
  } | null>(null);
  const abortRef = useRef(false);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://galaxyhub-tools-api.vercel.app';

  const freeCount = tools.filter((t) => !t.needKey).length;
  const keyCount = tools.filter((t) => t.needKey).length;
  const visibleTools = tools.filter((t) => {
    if (filterMode === 'free') return !t.needKey;
    if (filterMode === 'key') return t.needKey;
    return true;
  });

  const failedEndpoints = useMemo(() => {
    return tools
      .map((ep) => ({ ep, res: results[ep.id] }))
      .filter(({ res }) => res && (res.state === 'error' || res.state === 'limit'));
  }, [tools, results]);

  const errorBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    failedEndpoints.forEach(({ res }) => {
      const cat = res.category || classifyError(res.httpStatus, res.message);
      counts.set(cat, (counts.get(cat) || 0) + 1);
    });
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [failedEndpoints]);

  const handleCopyKey = () => {
    navigator.clipboard?.writeText(apiKey).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const buildHeaders = async (): Promise<Record<string, string>> => {
    const h: Record<string, string> = { 'X-Requested-With': 'GalaxyHub' };
    if (apiKey && apiKey.startsWith('glx_')) h['x-api-key'] = apiKey;
    if (auth.currentUser) {
      try {
        const freshToken = await auth.currentUser.getIdToken();
        if (freshToken) h.Authorization = `Bearer ${freshToken}`;
      } catch {
        if (authHeader) h.Authorization = authHeader;
      }
    } else if (authHeader) {
      h.Authorization = authHeader;
    }
    return h;
  };

  const probeEndpoint = async (ep: ToolDef, cachedHeaders?: Record<string, string>): Promise<EndpointCheckResult> => {
    const qs = new URLSearchParams();
    qs.set('id', ep.id);
    // probe=1 guarantees ZERO API key quota & ZERO user limit consumed on server
    qs.set('probe', '1');
    const paramPairs: string[] = [];
    if (!ep.needKey) {
      ep.params.forEach((p) => {
        if (p.defaultValue !== undefined && p.defaultValue !== '') {
          qs.set(p.name, p.defaultValue);
          paramPairs.push(`${p.name}=${p.defaultValue}`);
        }
      });
    }
    const sentParamsStr = paramPairs.length > 0 ? paramPairs.join('&') : '(tanpa param default)';
    const checkedAt = new Date().toLocaleTimeString('id-ID');

    const t0 = performance.now();
    try {
      const headers = cachedHeaders || (await buildHeaders());
      const resp = await fetch(`/api/gateway/proxy?${qs.toString()}`, {
        credentials: 'same-origin',
        headers,
        signal: AbortSignal.timeout(22_000),
      });
      const elapsed = Math.round(performance.now() - t0);
      const rawBody = await resp.text().catch(() => '');
      let payload: Record<string, unknown> | null = null;
      if (rawBody) {
        try {
          payload = JSON.parse(rawBody) as Record<string, unknown>;
        } catch {
          payload = null;
        }
      }
      const upstreamStatus =
        typeof payload?.upstreamStatus === 'number' ? payload.upstreamStatus : undefined;
      const errorCode =
        typeof payload?.code === 'string' && payload.code ? payload.code : undefined;

      if (resp.status === 429 || errorCode === 'RATE_LIMIT') {
        const msg = String(payload?.error || 'Rate-limit sementara server.');
        return {
          state: 'limit',
          httpStatus: 429,
          upstreamStatus,
          errorCode: errorCode || 'RATE_LIMIT',
          sentParams: sentParamsStr,
          checkedAt,
          latencyMs: elapsed,
          category: classifyError(429, msg),
          message: msg.slice(0, 260),
        };
      }
      if (!resp.ok || payload?.ok === false) {
        const fallbackBody = rawBody.replace(/\s+/g, ' ').trim().slice(0, 180);
        const msg = String(
          payload?.error || (fallbackBody ? `HTTP ${resp.status}: ${fallbackBody}` : `HTTP ${resp.status}`)
        ).slice(0, 260);
        return {
          state: 'error',
          httpStatus: resp.status,
          upstreamStatus,
          errorCode,
          sentParams: sentParamsStr,
          checkedAt,
          latencyMs: elapsed,
          category: classifyError(upstreamStatus ?? resp.status, msg),
          message: msg,
        };
      }
      return {
        state: 'ok',
        httpStatus: resp.status,
        latencyMs: Number(payload?.latencyMs ?? elapsed),
        checkedAt,
        message: 'Normal & aktif (0 kuota terpakai)',
      };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.name === 'TimeoutError'
            ? 'Timeout melebihi 22 detik'
            : err.message
          : 'Gagal terhubung ke server.';
      return {
        state: 'error',
        sentParams: sentParamsStr,
        checkedAt,
        latencyMs: Math.round(performance.now() - t0),
        category: classifyError(undefined, msg),
        message: msg.slice(0, 260),
      };
    }
  };

  const runBatchProbe = async (targets: ToolDef[]) => {
    if (targets.length === 0) return;
    abortRef.current = false;
    setIsCheckingAll(true);
    setSummaryBanner(null);

    const startAll = performance.now();
    const sharedHeaders = await buildHeaders();

    setProgress({ done: 0, total: targets.length });
    setResults((prev) => {
      const next = { ...prev };
      targets.forEach((ep) => {
        next[ep.id] = { state: 'checking' };
      });
      return next;
    });

    const collected = new Map<string, EndpointCheckResult>();
    const CONCURRENCY = 5;
    let cursor = 0;

    const worker = async () => {
      while (cursor < targets.length && !abortRef.current) {
        const idx = cursor;
        cursor += 1;
        const ep = targets[idx];
        const res = await probeEndpoint(ep, sharedHeaders);
        collected.set(ep.id, res);
        setResults((prev) => ({ ...prev, [ep.id]: res }));
        setProgress({ done: collected.size, total: targets.length });
      }
    };

    const workers = Array.from({ length: Math.min(CONCURRENCY, targets.length) }, () => worker());
    await Promise.all(workers);

    let ok = 0;
    let limit = 0;
    let error = 0;
    collected.forEach((r) => {
      if (r.state === 'ok') ok += 1;
      else if (r.state === 'limit') limit += 1;
      else if (r.state === 'error') error += 1;
    });

    setSummaryBanner({
      checkedAt: new Date().toLocaleTimeString('id-ID'),
      total: collected.size,
      ok,
      limit,
      error,
      elapsedSec: ((performance.now() - startAll) / 1000).toFixed(1),
      aborted: abortRef.current,
    });
    setIsCheckingAll(false);
  };

  const handleCheckSingle = async (ep: ToolDef) => {
    setResults((prev) => ({ ...prev, [ep.id]: { state: 'checking' } }));
    const res = await probeEndpoint(ep);
    setResults((prev) => ({ ...prev, [ep.id]: res }));
  };

  const handleCheckAll = async () => {
    if (isCheckingAll) {
      abortRef.current = true;
      return;
    }
    await runBatchProbe([...visibleTools]);
  };

  const handleRetryErrors = async () => {
    if (isCheckingAll || failedEndpoints.length === 0) return;
    await runBatchProbe(failedEndpoints.map((x) => x.ep));
  };

  const buildErrorLogReport = (): string => {
    const filterLabel =
      filterMode === 'free' ? 'Gratis' : filterMode === 'key' ? 'Key Server' : 'Semua';
    const checkedTotal = summaryBanner?.total ?? visibleTools.length;
    const okTotal =
      summaryBanner?.ok ??
      Object.values(results).filter((r) => r.state === 'ok').length;
    const limitTotal =
      summaryBanner?.limit ??
      failedEndpoints.filter(({ res }) => res.state === 'limit').length;
    const errTotal =
      summaryBanner?.error ??
      failedEndpoints.filter(({ res }) => res.state === 'error').length;

    const lines: string[] = [
      'LAPORAN LOG ERROR ENDPOINT GALAXYHUB',
      `Waktu Cek   : ${new Date().toLocaleString('id-ID')}`,
      `Sumber Web  : ${origin}`,
      `Filter      : ${filterLabel} | Key Server: ${globalKeyReady ? 'TERHUBUNG' : 'BELUM'}`,
      `Ringkasan   : Dicek ${checkedTotal} | OK ${okTotal} | Limit ${limitTotal} | Error ${errTotal}${summaryBanner ? ` (${summaryBanner.elapsedSec}s)` : ''}`,
    ];

    if (errorBreakdown.length > 0) {
      lines.push('', 'RINGKASAN KATEGORI ERROR:');
      for (const [cat, count] of errorBreakdown) {
        lines.push(`- ${cat}: ${count}`);
      }
    }

    lines.push('', `DETAIL ENDPOINT ERROR (${failedEndpoints.length}):`);
    failedEndpoints.forEach(({ ep, res }, idx) => {
      const cat = res.category || classifyError(res.upstreamStatus ?? res.httpStatus, res.message);
      const statusParts: string[] = [];
      if (res.httpStatus) statusParts.push(`HTTP ${res.httpStatus}`);
      if (res.upstreamStatus && res.upstreamStatus !== res.httpStatus) {
        statusParts.push(`Upstream ${res.upstreamStatus}`);
      }
      if (res.errorCode) statusParts.push(`Code: ${res.errorCode}`);
      if (typeof res.latencyMs === 'number') statusParts.push(`${res.latencyMs}ms`);
      const paramList =
        ep.params.length > 0
          ? ep.params.map((p) => `${p.name}:${p.type}${p.required ? '*' : ''}${p.defaultValue ? `=${p.defaultValue}` : ''}`).join(', ')
          : 'tanpa param';

      lines.push(
        `${idx + 1}. [${ep.folder}] ${ep.method} ${ep.upstreamPath} | ${ep.name} | ID: ${ep.id} | ${ep.needKey ? 'KEY_SERVER' : 'PUBLIK'}`,
        `   • Kategori : ${cat}`,
        `   • Status   : ${statusParts.join(' | ') || 'Network/Timeout'}`,
        `   • Param    : ${paramList} (terkirim: ${res.sentParams || '-'})`,
        `   • Pesan    : ${res.message || 'Gagal merespons'}`
      );
    });

    lines.push('', 'Kirim laporan log ini untuk dianalisis & diperbaiki.');
    return lines.join('\n');
  };

  const handleCopyErrorLog = async () => {
    if (failedEndpoints.length === 0) return;
    const report = buildErrorLogReport();
    let ok = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(report);
        ok = true;
      } catch {
        ok = false;
      }
    }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = report;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopiedErrorLog(true);
      window.setTimeout(() => setCopiedErrorLog(false), 2000);
    }
  };

  const renderBadge = (ep: ToolDef) => {
    const r = results[ep.id];
    if (!r || r.state === 'idle') {
      return (
        <span className="font-mono text-[11px] font-semibold text-[#52504A]">Siap Cek</span>
      );
    }
    if (r.state === 'checking') {
      return (
        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#0A0A0A]">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>Cek...</span>
        </span>
      );
    }
    if (r.state === 'ok') {
      return (
        <motion.span
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 400, damping: 24 }}
          className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#0F7B53] text-white border border-[#0A0A0A] font-mono text-[11px] font-bold"
        >
          <CheckCircle2 className="w-3 h-3" />
          <span>OK · {r.latencyMs ?? 0}ms</span>
        </motion.span>
      );
    }
    if (r.state === 'limit') {
      return (
        <motion.span
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 400, damping: 24 }}
          title={r.message}
          className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#ECEAE3] text-[#0A0A0A] border-2 border-[#D61F26] font-mono text-[11px] font-bold"
        >
          <AlertTriangle className="w-3 h-3 text-[#D61F26]" />
          <span>LIMIT</span>
        </motion.span>
      );
    }
    return (
      <motion.span
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 400, damping: 24 }}
        title={r.message}
        className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#D61F26] text-white border border-[#0A0A0A] font-mono text-[11px] font-bold"
      >
        <ShieldAlert className="w-3 h-3" />
        <span>ERROR {r.httpStatus ? `(${r.httpStatus})` : ''}</span>
      </motion.span>
    );
  };

  const limitDisplayText = isAdmin
    ? typeof upstreamLimitRemaining === 'number'
      ? `Limit Server: ${upstreamLimitRemaining.toLocaleString('id-ID')}${
          typeof upstreamLimitTotal === 'number'
            ? ` / ${upstreamLimitTotal.toLocaleString('id-ID')}`
            : ''
        }`
      : 'Limit Server: Sync Admin'
    : `Sisa Limit: ${limitBalance.toLocaleString('id-ID')}`;

  return (
    <div className="space-y-8">
      <div className="space-y-2 border-b-[3px] border-[#0A0A0A] pb-5">
        <div className="inline-block manga-stamp px-2.5 py-0.5 text-[10px]">
          DOKUMENTASI REST API · {tools.length} ENDPOINT
        </div>
        <h2 className="font-display text-3xl sm:text-4xl text-[#0A0A0A]">
          Katalog Lengkap REST API GalaxyHub
        </h2>
        <p className="text-sm text-[#52504A] max-w-2xl leading-relaxed font-medium">
          Seluruh {tools.length} endpoint aktif ({freeCount} gratis publik &amp; {keyCount} terhubung satu jalur API Key server GalaxyHub). Cek kesehatan endpoint tidak memakan kuota API Key maupun limit user.
        </p>
      </div>

      {/* Bot API Key (Freely Customizable) + One-Path Server Key Status */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24 }}
          className="lg:col-span-7 manga-panel bg-[#FFFFFF] p-5 flex flex-col justify-between gap-4"
        >
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#0A0A0A]">
                <Bot className="w-4 h-4" />
                <span>API Key Bot Pribadi</span>
              </div>
              <span className="font-mono text-[11px] text-[#0F7B53] font-bold tabular-nums">
                {limitDisplayText}
              </span>
            </div>
            <p className="text-xs text-[#52504A] leading-relaxed">
              Gunakan untuk autentikasi skrip Bot WhatsApp / Telegram Anda ke{' '}
              <code className="font-mono font-bold text-[#0A0A0A]">{origin}</code>.
            </p>
            <div className="bg-[#FAF8F3] border-2 border-[#0A0A0A] px-3.5 py-2.5">
              <code className="block font-mono text-xs font-bold text-[#0A0A0A] break-all">
                {apiKey}
              </code>
            </div>

          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopyKey}
              className="manga-btn-ink px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Disalin' : 'Salin Key'}</span>
            </button>
            <button
              type="button"
              onClick={onRegenerateKey}
              className="manga-btn-paper px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Ganti Key</span>
            </button>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.06 }}
          className="lg:col-span-5 manga-panel-ink p-5 flex flex-col justify-between gap-3"
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-mono text-[11px] font-bold text-[#FF6B6B]">
              <KeyRound className="w-4 h-4" />
              <span>JALUR API KEY SERVER</span>
            </div>
            <div className="font-display text-lg text-[#FAF8F3]">
              {globalKeyReady ? 'Satu Jalur Terhubung (Admin)' : 'Menunggu Admin'}
            </div>
            <p className="text-xs text-[#DCDAD2] leading-relaxed">
              Anda <strong>tidak perlu</strong> daftar atau mengambil API Key tambahan. Seluruh{' '}
              {keyCount} endpoint ber-key otomatis memakai 1 API Key server yang disediakan Admin.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="font-mono text-[11px] font-bold text-[#19C37D]">
              {freeCount} Publik · {keyCount} Key Admin
            </div>
            {!isAdmin && onOpenTopUp && (
              <button
                type="button"
                onClick={onOpenTopUp}
                className="manga-btn-crimson px-3.5 py-1.5 text-[11px] cursor-pointer"
              >
                TopUp Limit
              </button>
            )}
          </div>
        </motion.div>
      </div>

      {/* Compact Filter Row + Cek Semua DIRECTLY next to Key Server with identical compact sizing */}
      <div className="flex items-center gap-2 flex-wrap">
        {[
          { id: 'all', label: `Semua (${tools.length})` },
          { id: 'free', label: `Gratis (${freeCount})` },
          { id: 'key', label: `Key Server (${keyCount})` },
        ].map((f) => (
          <motion.button
            key={f.id}
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => setFilterMode(f.id as 'all' | 'free' | 'key')}
            className={`px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
              filterMode === f.id ? 'manga-btn-ink' : 'manga-btn-paper'
            }`}
          >
            {f.label}
          </motion.button>
        ))}

        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={handleCheckAll}
          title="Cek cepat seluruh endpoint tanpa memakan API Key"
          className={`px-4 py-2 text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
            isCheckingAll
              ? 'manga-btn-paper border-[#D61F26] text-[#D61F26]'
              : 'manga-btn-crimson'
          }`}
        >
          {isCheckingAll ? (
            <>
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop ({progress.done}/{progress.total})</span>
            </>
          ) : (
            <>
              <Activity className="w-3.5 h-3.5" />
              <span>Cek Semua ({visibleTools.length})</span>
            </>
          )}
        </motion.button>

        {!isCheckingAll && failedEndpoints.length > 0 && (
          <>
            <motion.button
              type="button"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              whileTap={{ scale: 0.94 }}
              onClick={handleRetryErrors}
              className="manga-btn-paper px-3.5 sm:px-4 py-2 text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer text-[#D61F26]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Cek Ulang Error ({failedEndpoints.length})</span>
            </motion.button>

            <motion.button
              type="button"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              whileTap={{ scale: 0.94 }}
              onClick={handleCopyErrorLog}
              title="Salin seluruh rincian error endpoint lengkap untuk dikirim & diperbaiki"
              className={`px-3.5 sm:px-4 py-2 text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
                copiedErrorLog
                  ? 'manga-btn-ink text-[#19C37D]'
                  : 'manga-btn-ink text-[#FAF8F3]'
              }`}
            >
              {copiedErrorLog ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedErrorLog ? 'Log Eror Disalin!' : 'Salin Log Eror'}</span>
            </motion.button>
          </>
        )}
      </div>

      {/* Progress Bar when checking */}
      <AnimatePresence>
        {isCheckingAll && progress.total > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="manga-panel bg-[#FFFFFF] p-3.5 space-y-2 overflow-hidden"
          >
            <div className="flex items-center justify-between font-mono text-[11px] font-bold text-[#0A0A0A]">
              <span>Memeriksa cepat (5 paralel · 0 kuota API Key)...</span>
              <span className="tabular-nums">
                {progress.done}/{progress.total} (
                {Math.round((progress.done / progress.total) * 100)}%)
              </span>
            </div>
            <div className="w-full h-3 bg-[#ECEAE3] border-2 border-[#0A0A0A] overflow-hidden">
              <motion.div
                className="h-full bg-[#D61F26]"
                initial={{ width: 0 }}
                animate={{ width: `${Math.round((progress.done / progress.total) * 100)}%` }}
                transition={{ duration: 0.15 }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Complete Summary & Categorized Error Diagnosis */}
      <AnimatePresence>
        {summaryBanner && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            role="alert"
            className="border-[3px] border-[#0A0A0A] shadow-[6px_6px_0px_#0A0A0A] bg-[#FFFFFF] p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="font-display text-base sm:text-lg text-[#0A0A0A]">
                  Kesimpulan Pemeriksaan {summaryBanner.total} Endpoint
                  {summaryBanner.aborted ? ' (Dihentikan)' : ''}
                </div>
                <div className="font-mono text-[11px] text-[#52504A]">
                  Selesai dalam {summaryBanner.elapsedSec} detik · Pukul {summaryBanner.checkedAt} · 0 kuota API Key terpakai
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold">
                <span className="px-2.5 py-1 bg-[#0F7B53] text-white border border-[#0A0A0A]">
                  OK: {summaryBanner.ok}
                </span>
                <span className="px-2.5 py-1 bg-[#FFF9E6] text-[#0A0A0A] border border-[#D61F26]">
                  Limit: {summaryBanner.limit}
                </span>
                <span className="px-2.5 py-1 bg-[#D61F26] text-white border border-[#0A0A0A]">
                  Error: {summaryBanner.error}
                </span>
              </div>
            </div>

            {failedEndpoints.length === 0 ? (
              <div className="bg-[#E9F7F1] border-2 border-[#0F7B53] px-4 py-3 text-xs font-bold text-[#0F7B53] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Semua endpoint yang dicek berjalan normal dan aktif tanpa kendala!
                </span>
              </div>
            ) : (
              <div className="space-y-3 border-t-2 border-[#0A0A0A] pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-bold text-[#0A0A0A] uppercase">
                    Ringkasan Lokasi Error:
                  </span>
                  {errorBreakdown.map(([cat, count]) => (
                    <span
                      key={cat}
                      className="px-2 py-0.5 bg-[#ECEAE3] border border-[#0A0A0A] font-mono text-[10px] font-bold text-[#D61F26]"
                    >
                      {cat}: {count}
                    </span>
                  ))}
                </div>

                <div className="max-h-72 overflow-y-auto border-2 border-[#0A0A0A] divide-y divide-[#0A0A0A]/15 bg-[#FAF8F3]">
                  {failedEndpoints.map(({ ep, res }) => (
                    <div
                      key={ep.id}
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[#0A0A0A]">{ep.name}</span>
                          <code className="font-mono text-[10px] px-1.5 py-0.5 bg-[#FFFFFF] border border-[#0A0A0A]/30 text-[#52504A]">
                            {ep.upstreamPath}
                          </code>
                          <span className="px-1.5 py-0.5 bg-[#D61F26] text-white font-mono text-[9px] font-bold">
                            {res.category || classifyError(res.httpStatus, res.message)}
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-[#D61F26] break-words">
                          {res.message || 'Gagal merespons'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenTool(ep)}
                        className="manga-btn-ink px-3 py-1 text-[11px] inline-flex items-center gap-1 cursor-pointer shrink-0 self-start sm:self-center"
                      >
                        <Play className="w-3 h-3" />
                        <span>Tes</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Endpoint Ledger Table */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.05 }}
        transition={{ type: 'spring', stiffness: 300, damping: 26 }}
        className="manga-panel overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#0A0A0A] text-xs font-mono text-[#FAF8F3] border-b-2 border-[#0A0A0A]">
              <tr>
                <th className="py-3 px-4 text-left font-bold">KATEGORI</th>
                <th className="py-3 px-4 text-left font-bold">ENDPOINT</th>
                <th className="py-3 px-4 text-left font-bold">NAMA TOOL</th>
                <th className="py-3 px-4 text-left font-bold">AKSES</th>
                <th className="py-3 px-4 text-left font-bold">STATUS</th>
                <th className="py-3 px-4 text-right font-bold">AKSI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0A0A0A]/15 bg-[#FFFFFF]">
              {visibleTools.map((ep) => {
                const rowResult = results[ep.id];
                return (
                  <tr key={ep.id} className="hover:bg-[#F2EFE8] transition-colors">
                    <td className="py-3 px-4 font-mono text-[11px] font-bold uppercase whitespace-nowrap text-[#52504A]">
                      {ep.folder}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#0A0A0A] whitespace-nowrap">
                      {ep.upstreamPath}
                    </td>
                    <td className="py-3 px-4 font-bold text-[#0A0A0A]">
                      <div>{ep.name}</div>
                      {rowResult &&
                        (rowResult.state === 'error' || rowResult.state === 'limit') &&
                        rowResult.message && (
                          <div className="font-mono text-[10px] font-normal text-[#D61F26] max-w-[300px] break-words mt-0.5">
                            [{rowResult.category || 'Error'}] {rowResult.message}
                          </div>
                        )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {ep.needKey ? (
                        <span className="px-2 py-0.5 bg-[#D61F26] text-white border border-[#0A0A0A] font-mono text-[10px] font-bold">
                          KEY SERVER
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-[#E9F7F1] text-[#0F7B53] border border-[#0F7B53] font-mono text-[10px] font-bold">
                          GRATIS
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">{renderBadge(ep)}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.92 }}
                          onClick={() => handleCheckSingle(ep)}
                          disabled={rowResult?.state === 'checking'}
                          className="manga-btn-paper px-2.5 py-1 text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw
                            className={`w-3 h-3 ${
                              rowResult?.state === 'checking' ? 'animate-spin' : ''
                            }`}
                          />
                          <span>Cek</span>
                        </motion.button>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.92 }}
                          onClick={() => onOpenTool(ep)}
                          className="manga-btn-ink px-3 py-1 text-xs inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Play className="w-3 h-3" />
                          <span>Tes</span>
                        </motion.button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
}

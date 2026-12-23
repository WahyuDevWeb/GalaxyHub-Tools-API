import { useState } from 'react';
import { motion } from 'framer-motion';
import {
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
  const [filterMode, setFilterMode] = useState<'all' | 'free' | 'key'>('all');
  const [results, setResults] = useState<Record<string, EndpointCheckResult>>({});

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://galaxyhub-tools-api.vercel.app';

  const freeCount = tools.filter((t) => !t.needKey).length;
  const keyCount = tools.filter((t) => t.needKey).length;
  const visibleTools = tools.filter((t) => {
    if (filterMode === 'free') return !t.needKey;
    if (filterMode === 'key') return t.needKey;
    return true;
  });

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

  const handleCheckSingle = async (ep: ToolDef) => {
    setResults((prev) => ({ ...prev, [ep.id]: { state: 'checking' } }));
    const res = await probeEndpoint(ep);
    setResults((prev) => ({ ...prev, [ep.id]: res }));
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

      {/* Compact Filter Row */}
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
      </div>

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

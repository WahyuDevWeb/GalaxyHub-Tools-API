import { useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  KeyRound,
  Loader2,
  Play,
  RefreshCw,
  Server,
  ShieldAlert,
  Square,
} from 'lucide-react';
import { TOOLS_CATALOG, type ToolDef } from '../data/toolsCatalog';
import { auth } from '../firebase';

interface ApiDocsViewProps {
  apiKey: string;
  limitBalance: number;
  totalLimitUsed: number;
  isAdmin: boolean;
  globalKeyReady: boolean;
  authHeader: string;
  onRegenerateKey: () => void;
  onOpenTopUp: () => void;
  onOpenAdminPanel: () => void;
  onOpenTool: (tool: ToolDef) => void;
}

type CheckState = 'idle' | 'checking' | 'ok' | 'need_key' | 'limit' | 'error';

interface EndpointCheckResult {
  state: CheckState;
  latencyMs?: number;
  httpStatus?: number;
  message?: string;
}

export function ApiDocsView({
  apiKey,
  limitBalance,
  totalLimitUsed,
  isAdmin,
  globalKeyReady,
  authHeader,
  onRegenerateKey,
  onOpenTopUp,
  onOpenAdminPanel,
  onOpenTool,
}: ApiDocsViewProps) {
  const [copied, setCopied] = useState(false);
  const [filter, setFilter] = useState<'all' | 'free' | 'key'>('all');
  const [results, setResults] = useState<Record<string, EndpointCheckResult>>({});
  const [isCheckingAll, setIsCheckingAll] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [summaryBanner, setSummaryBanner] = useState<{
    checkedAt: string;
    total: number;
    ok: number;
    needKey: number;
    limit: number;
    error: number;
  } | null>(null);
  const abortRef = useRef(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://your-app.vercel.app';

  const apiEndpoints = TOOLS_CATALOG.filter((t) => {
    if (filter === 'free') return !t.needKey;
    if (filter === 'key') return t.needKey;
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

  const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

  const probeEndpoint = async (ep: ToolDef, retryCount = 0): Promise<EndpointCheckResult> => {
    const qs = new URLSearchParams();
    qs.set('id', ep.id);
    // probe=1 verifies reachability & default key acceptance WITHOUT consuming limit quota!
    qs.set('probe', '1');
    if (!ep.needKey) {
      ep.params.forEach((p) => {
        if (p.defaultValue !== undefined && p.defaultValue !== '') {
          qs.set(p.name, p.defaultValue);
        }
      });
    }

    const t0 = performance.now();
    try {
      const headers = await buildHeaders();
      const resp = await fetch(`/api/nexa/proxy?${qs.toString()}`, {
        credentials: 'same-origin',
        headers,
        signal: AbortSignal.timeout(20_000),
      });
      const elapsed = Math.round(performance.now() - t0);
      const payload = (await resp.json().catch(() => null)) as Record<string, unknown> | null;

      // Auto-retry once on HTTP 429 rate-limit to prevent burst false-negatives
      if ((resp.status === 429 || payload?.code === 'RATE_LIMIT') && retryCount < 1 && !abortRef.current) {
        await sleep(1500);
        return probeEndpoint(ep, retryCount + 1);
      }

      if (payload?.code === 'NEXA_KEY_REQUIRED') {
        return {
          state: 'need_key',
          httpStatus: resp.status,
          latencyMs: elapsed,
          message: String(payload.error || 'Menunggu API Key Default dari Admin.'),
        };
      }
      if (resp.status === 429 || payload?.code === 'RATE_LIMIT') {
        return {
          state: 'limit',
          httpStatus: 429,
          latencyMs: elapsed,
          message: String(payload?.error || 'Terkena batas rate-limit sementara server.'),
        };
      }
      if (!resp.ok || payload?.ok === false) {
        return {
          state: 'error',
          httpStatus: resp.status,
          latencyMs: elapsed,
          message: String(payload?.error || `HTTP ${resp.status}`).slice(0, 140),
        };
      }
      return {
        state: 'ok',
        httpStatus: resp.status,
        latencyMs: Number(payload?.latencyMs ?? elapsed),
        message: 'Tersambung & normal',
      };
    } catch (err) {
      return {
        state: 'error',
        latencyMs: Math.round(performance.now() - t0),
        message: err instanceof Error ? err.message : 'Gagal terhubung.',
      };
    }
  };

  const handleCheckSingle = async (ep: ToolDef) => {
    setResults((prev) => ({ ...prev, [ep.id]: { state: 'checking' } }));
    const res = await probeEndpoint(ep);
    setResults((prev) => ({ ...prev, [ep.id]: res }));
  };

  // Sequential rate-limit-safe probe (concurrency = 1, 350ms gap, auto-retry on 429)
  const handleCheckAll = async () => {
    if (isCheckingAll) {
      abortRef.current = true;
      return;
    }

    abortRef.current = false;
    setIsCheckingAll(true);
    setSummaryBanner(null);

    const targets = [...apiEndpoints];
    setProgress({ done: 0, total: targets.length });
    setResults((prev) => {
      const next = { ...prev };
      targets.forEach((ep) => {
        next[ep.id] = { state: 'checking' };
      });
      return next;
    });

    const collected = new Map<string, EndpointCheckResult>();

    for (let i = 0; i < targets.length; i += 1) {
      if (abortRef.current) break;
      const ep = targets[i];
      const res = await probeEndpoint(ep);
      collected.set(ep.id, res);
      setResults((prev) => ({ ...prev, [ep.id]: res }));
      setProgress({ done: collected.size, total: targets.length });
      if (i < targets.length - 1 && !abortRef.current) {
        await sleep(350);
      }
    }

    let ok = 0;
    let needKey = 0;
    let limit = 0;
    let error = 0;
    collected.forEach((r) => {
      if (r.state === 'ok') ok += 1;
      else if (r.state === 'need_key') needKey += 1;
      else if (r.state === 'limit') limit += 1;
      else if (r.state === 'error') error += 1;
    });

    setSummaryBanner({
      checkedAt: new Date().toLocaleTimeString('id-ID'),
      total: collected.size,
      ok,
      needKey,
      limit,
      error,
    });
    setIsCheckingAll(false);
  };

  const renderBadge = (ep: ToolDef) => {
    const r = results[ep.id];
    if (!r || r.state === 'idle') {
      return (
        <span className="font-mono text-[11px] font-bold text-[#52504A]">
          {ep.needKey ? (globalKeyReady ? 'Siap (Default)' : 'Menunggu Admin') : 'Siap Cek'}
        </span>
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
        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#0F7B53] text-white border border-[#0A0A0A] font-mono text-[11px] font-bold">
          <CheckCircle2 className="w-3 h-3" />
          <span>OK · {r.latencyMs ?? 0}ms</span>
        </span>
      );
    }
    if (r.state === 'need_key') {
      return (
        <span
          title={r.message}
          className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#ECEAE3] text-[#0A0A0A] border-2 border-[#0A0A0A] font-mono text-[11px] font-bold"
        >
          <KeyRound className="w-3 h-3 text-[#D61F26]" />
          <span>BUTUH KEY</span>
        </span>
      );
    }
    if (r.state === 'limit') {
      return (
        <span
          title={r.message}
          className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#ECEAE3] text-[#0A0A0A] border-2 border-[#D61F26] font-mono text-[11px] font-bold"
        >
          <AlertTriangle className="w-3 h-3 text-[#D61F26]" />
          <span>LIMIT</span>
        </span>
      );
    }
    return (
      <span
        title={r.message}
        className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#D61F26] text-white border border-[#0A0A0A] font-mono text-[11px] font-bold"
      >
        <ShieldAlert className="w-3 h-3" />
        <span>ERROR</span>
      </span>
    );
  };

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <div className="inline-block manga-stamp px-2.5 py-0.5 text-[11px]">
          GALAXYHUB REST API · {TOOLS_CATALOG.length} ENDPOINT
        </div>
        <h2 className="font-display text-3xl sm:text-4xl text-[#0A0A0A]">
          Dokumentasi Endpoint &amp; Limit Akun
        </h2>
        <p className="text-sm text-[#52504A] max-w-2xl leading-relaxed font-medium">
          Seluruh endpoint langsung siap dipakai menggunakan konfigurasi default Admin — Anda tidak perlu membuat API Key eksternal sendiri.
        </p>
      </div>

      {/* Two Clean Cards: Personal Bot Key + Limit Balance / Global Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Card 1: Personal GalaxyHub Bot API Key */}
        <div className="manga-panel bg-[#FFFFFF] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#0A0A0A]">
                <Bot className="w-4 h-4" />
                <span>01 · API KEY BOT PRIBADI</span>
              </div>
              <span className="font-mono text-[10px] font-bold px-2 py-0.5 bg-[#0A0A0A] text-white">
                OTOMATIS AKTIF
              </span>
            </div>
            <p className="text-xs text-[#52504A] leading-relaxed">
              Gunakan key pribadi ini pada skrip Bot WhatsApp / Telegram Anda untuk memanggil endpoint di <code className="font-mono font-bold text-[#0A0A0A]">{origin}</code>.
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
              className="manga-btn-ink px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Disalin' : 'Salin Key Bot'}</span>
            </button>
            <button
              type="button"
              onClick={onRegenerateKey}
              className="manga-btn-paper px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Rotasi Key Bot</span>
            </button>
          </div>
        </div>

        {/* Card 2: Limit Balance & Default Server API Status */}
        <div className="manga-panel screentone-light p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3 bg-[#FFFFFF] border-2 border-[#0A0A0A] p-4 shadow-[3px_3px_0px_#0A0A0A]">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#0A0A0A]">
                <Server className="w-4 h-4 text-[#D61F26]" />
                <span>02 · LIMIT &amp; SERVER DEFAULT</span>
              </div>
              <span
                className={`font-mono text-[10px] font-bold px-2 py-0.5 border border-[#0A0A0A] ${
                  globalKeyReady
                    ? 'bg-[#0F7B53] text-white'
                    : 'bg-[#ECEAE3] text-[#D61F26]'
                }`}
              >
                {globalKeyReady ? 'API DEFAULT AKTIF' : 'MENUNGGU ADMIN'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#FAF8F3] border border-[#0A0A0A] px-3 py-2">
                <div className="font-mono text-[10px] text-[#52504A] font-bold">SISA LIMIT</div>
                <div className="font-mono text-xl font-bold text-[#0F7B53] tabular-nums">
                  {isAdmin ? '∞' : limitBalance.toLocaleString('id-ID')}
                </div>
              </div>
              <div className="bg-[#FAF8F3] border border-[#0A0A0A] px-3 py-2">
                <div className="font-mono text-[10px] text-[#52504A] font-bold">TERPAKAI</div>
                <div className="font-mono text-xl font-bold text-[#0A0A0A] tabular-nums">
                  {totalLimitUsed.toLocaleString('id-ID')}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!isAdmin && (
              <button
                type="button"
                onClick={onOpenTopUp}
                className="manga-btn-crimson px-4 py-2.5 text-xs inline-flex items-center gap-2 cursor-pointer"
              >
                <Coins className="w-3.5 h-3.5" />
                <span>TopUp Limit</span>
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdminPanel}
                className="manga-btn-ink px-4 py-2.5 text-xs inline-flex items-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Kelola Key Default (Admin)</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Filter + Rate-Limit-Safe Check All */}
      <div className="space-y-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          {[
            { id: 'all', label: `Semua (${TOOLS_CATALOG.length})` },
            { id: 'free', label: `Gratis (${TOOLS_CATALOG.filter((t) => !t.needKey).length})` },
            { id: 'key', label: `Server Key (${TOOLS_CATALOG.filter((t) => t.needKey).length})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={isCheckingAll}
              onClick={() => setFilter(item.id as 'all' | 'free' | 'key')}
              className={`px-4 py-2 text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                filter === item.id ? 'manga-btn-ink' : 'manga-btn-paper'
              }`}
            >
              {item.label}
            </button>
          ))}

          <button
            type="button"
            onClick={handleCheckAll}
            className={`px-4 py-2 text-xs font-bold cursor-pointer whitespace-nowrap inline-flex items-center gap-2 ${
              isCheckingAll ? 'manga-btn-paper border-[#D61F26] text-[#D61F26]' : 'manga-btn-crimson'
            }`}
          >
            {isCheckingAll ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Hentikan ({progress.done}/{progress.total})</span>
              </>
            ) : (
              <>
                <Activity className="w-3.5 h-3.5" />
                <span>Cek Semua Endpoint</span>
              </>
            )}
          </button>
        </div>
        <p className="font-mono text-[11px] text-[#52504A]">
          * Pengecekan berjalan berurutan dengan jeda aman anti rate-limit &amp; auto-retry 1x jika HTTP 429. Tidak memakan saldo limit Anda (0 limit).
        </p>
      </div>

      {summaryBanner && (
        <div
          role="alert"
          className="border-[3px] border-[#0A0A0A] shadow-[6px_6px_0px_#0A0A0A] bg-[#FFFFFF] p-5 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="font-display text-base sm:text-lg text-[#0A0A0A]">
              Hasil Pemeriksaan {summaryBanner.total} Endpoint
            </div>
            <span className="font-mono text-[11px] text-[#52504A]">
              Dicek pukul {summaryBanner.checkedAt}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs font-bold">
            <span className="px-2.5 py-1 bg-[#0F7B53] text-white border border-[#0A0A0A]">
              OK: {summaryBanner.ok}
            </span>
            <span className="px-2.5 py-1 bg-[#ECEAE3] text-[#0A0A0A] border border-[#0A0A0A]">
              Butuh Key: {summaryBanner.needKey}
            </span>
            <span className="px-2.5 py-1 bg-[#F2EFE8] text-[#0A0A0A] border border-[#D61F26]">
              Limit: {summaryBanner.limit}
            </span>
            <span className="px-2.5 py-1 bg-[#D61F26] text-white border border-[#0A0A0A]">
              Error: {summaryBanner.error}
            </span>
          </div>
          {(summaryBanner.limit > 0 || summaryBanner.error > 0) && (
            <p className="text-xs text-[#52504A] leading-relaxed">
              Catatan: Endpoint berstatus <strong>ERROR</strong> / <strong>LIMIT</strong> bisa disebabkan oleh server pihak ketiga sedang sibuk/gangguan atau rate-limit sementara. Klik tombol <strong>Cek</strong> per baris untuk menguji ulang.
            </p>
          )}
        </div>
      )}

      {/* Endpoint Ledger Table */}
      <div className="manga-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#0A0A0A] text-xs font-mono text-[#FAF8F3] border-b-2 border-[#0A0A0A]">
              <tr>
                <th className="py-3 px-4 text-left font-bold">KATEGORI</th>
                <th className="py-3 px-4 text-left font-bold">ENDPOINT</th>
                <th className="py-3 px-4 text-left font-bold">NAMA TOOL</th>
                <th className="py-3 px-4 text-left font-bold">STATUS</th>
                <th className="py-3 px-4 text-right font-bold">AKSI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0A0A0A]/15 bg-[#FFFFFF]">
              {apiEndpoints.map((ep) => {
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
                      {rowResult && (rowResult.state === 'error' || rowResult.state === 'limit' || rowResult.state === 'need_key') && rowResult.message && (
                        <div className="font-mono text-[10px] font-normal text-[#D61F26] max-w-[260px] truncate mt-0.5">
                          {rowResult.message}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">{renderBadge(ep)}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCheckSingle(ep)}
                          disabled={rowResult?.state === 'checking'}
                          className="manga-btn-paper px-2.5 py-1 text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3 h-3 ${rowResult?.state === 'checking' ? 'animate-spin' : ''}`} />
                          <span>Cek</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenTool(ep)}
                          className="manga-btn-ink px-3 py-1 text-xs inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Play className="w-3 h-3" />
                          <span>Tes</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

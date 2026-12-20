import { useRef, useState } from 'react';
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
  Server,
  ShieldAlert,
  Square,
} from 'lucide-react';
import { TOOLS_CATALOG, type ToolDef } from '../data/toolsCatalog';
import { auth } from '../firebase';

interface ApiDocsViewProps {
  apiKey: string;
  nexaApiKey: string;
  authHeader: string;
  onRegenerateKey: () => void;
  onOpenKeyManager: () => void;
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
  nexaApiKey,
  authHeader,
  onRegenerateKey,
  onOpenKeyManager,
  onOpenTool,
}: ApiDocsViewProps) {
  const [copied, setCopied] = useState(false);
  const [filter, setFilter] = useState<'all' | 'free' | 'key'>('all');
  const [results, setResults] = useState<Record<string, EndpointCheckResult>>({});
  const [isCheckingAll, setIsCheckingAll] = useState(false);
  const [keyRequiredNotice, setKeyRequiredNotice] = useState(false);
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
    if (nexaApiKey) h['x-nexa-key'] = nexaApiKey;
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

  const probeEndpoint = async (ep: ToolDef): Promise<EndpointCheckResult> => {
    if (ep.needKey && !nexaApiKey) {
      return {
        state: 'need_key',
        message: 'Buka menu titik tiga (⋮) kanan atas lalu klik Create API Key.',
      };
    }

    const qs = new URLSearchParams();
    qs.set('id', ep.id);
    // probe=1 verifies reachability & API key acceptance WITHOUT consuming user quota or firing orders!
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
        signal: AbortSignal.timeout(18_000),
      });
      const elapsed = Math.round(performance.now() - t0);
      const payload = (await resp.json().catch(() => null)) as Record<string, unknown> | null;

      if (payload?.code === 'NEXA_KEY_REQUIRED') {
        return {
          state: 'need_key',
          httpStatus: resp.status,
          latencyMs: elapsed,
          message: String(payload.error || 'Butuh API Key aktif.'),
        };
      }
      if (resp.status === 429 || payload?.code === 'RATE_LIMIT') {
        return {
          state: 'limit',
          httpStatus: 429,
          latencyMs: elapsed,
          message: String(payload?.error || 'Terkena batas limit.'),
        };
      }
      if (!resp.ok || payload?.ok === false) {
        return {
          state: 'error',
          httpStatus: resp.status,
          latencyMs: elapsed,
          message: String(payload?.error || `HTTP ${resp.status}`).slice(0, 120),
        };
      }
      return {
        state: 'ok',
        httpStatus: resp.status,
        latencyMs: Number(payload?.latencyMs ?? elapsed),
        message: 'Tersambung & merespons',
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

  const handleCheckAll = async () => {
    if (isCheckingAll) {
      abortRef.current = true;
      return;
    }

    // Require user to save their API Key first before running Check All
    if (!nexaApiKey || !nexaApiKey.trim()) {
      setKeyRequiredNotice(true);
      return;
    }
    setKeyRequiredNotice(false);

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
    const queue = [...targets];
    const concurrency = 4;

    const worker = async () => {
      while (queue.length > 0 && !abortRef.current) {
        const ep = queue.shift();
        if (!ep) break;
        const res = await probeEndpoint(ep);
        collected.set(ep.id, res);
        setResults((prev) => ({ ...prev, [ep.id]: res }));
        setProgress({ done: collected.size, total: targets.length });
      }
    };

    await Promise.all(Array.from({ length: concurrency }, () => worker()));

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
          {ep.needKey ? 'Butuh Key' : 'Siap Cek'}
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
        <button
          type="button"
          onClick={onOpenKeyManager}
          className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#ECEAE3] text-[#0A0A0A] border-2 border-[#0A0A0A] font-mono text-[11px] font-bold cursor-pointer"
        >
          <KeyRound className="w-3 h-3 text-[#D61F26]" />
          <span>BUTUH KEY</span>
        </button>
      );
    }
    if (r.state === 'limit') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#ECEAE3] text-[#0A0A0A] border-2 border-[#D61F26] font-mono text-[11px] font-bold">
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
          Dokumentasi Endpoint &amp; API Key
        </h2>
        <p className="text-sm text-[#52504A] max-w-2xl leading-relaxed font-medium">
          Panggil seluruh endpoint GalaxyHub langsung dari bot WhatsApp, Telegram, website, atau skrip backend menggunakan API key pribadi Anda.
        </p>
      </div>

      {/* Two Clearly Separated API Key Cards (so users never confuse them!) */}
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
                KHUSUS BOT
              </span>
            </div>
            <p className="text-xs text-[#52504A] leading-relaxed">
              Dipakai di skrip Bot WA/Telegram untuk akses ke GalaxyHub (<code className="font-mono font-bold text-[#0A0A0A]">{origin}</code>). <strong>Bukan</strong> key dari Create API Key.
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

        {/* Card 2: Server Endpoint API Key */}
        <div className="manga-panel screentone-light p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2 bg-[#FFFFFF] border-2 border-[#0A0A0A] p-4 shadow-[3px_3px_0px_#0A0A0A]">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#D61F26]">
                <Server className="w-4 h-4" />
                <span>02 · API KEY ENDPOINT</span>
              </div>
              <span
                className={`font-mono text-[10px] font-bold px-2 py-0.5 border border-[#0A0A0A] ${
                  nexaApiKey?.trim()
                    ? 'bg-[#0F7B53] text-white'
                    : 'bg-[#ECEAE3] text-[#D61F26]'
                }`}
              >
                {nexaApiKey?.trim() ? 'TERPASANG' : 'BELUM DISET'}
              </span>
            </div>
            <p className="text-xs text-[#52504A] leading-relaxed">
              Kunci terpisah untuk mengaktifkan <strong>{TOOLS_CATALOG.filter((t) => t.needKey).length} endpoint premium</strong> dan wajib diisi sebelum menjalankan <strong>Cek Semua Endpoint</strong>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenKeyManager}
              className="manga-btn-crimson px-4 py-2.5 text-xs inline-flex items-center gap-2 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{nexaApiKey?.trim() ? 'Kelola API Key' : 'Create API Key'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Warning banner if user clicks Check All before saving Server API Key */}
      {keyRequiredNotice && !nexaApiKey?.trim() && (
        <div
          role="alert"
          className="border-[3px] border-[#0A0A0A] bg-[#D61F26] text-white p-4 shadow-[5px_5px_0px_#0A0A0A] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-xs sm:text-sm font-bold leading-snug">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>
              Masukkan &amp; simpan API Key terlebih dahulu lewat tombol <strong>Create API Key</strong> sebelum menjalankan Cek Semua Endpoint (pengecekan tidak memakan kuota).
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setKeyRequiredNotice(false);
              onOpenKeyManager();
            }}
            className="bg-white text-[#0A0A0A] border-2 border-[#0A0A0A] px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer shrink-0 inline-flex items-center gap-1.5"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Create API Key</span>
          </button>
        </div>
      )}

      {/* Filter + Check All */}
      <div className="space-y-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          {[
            { id: 'all', label: `Semua (${TOOLS_CATALOG.length})` },
            { id: 'free', label: `Gratis (${TOOLS_CATALOG.filter((t) => !t.needKey).length})` },
            { id: 'key', label: `Butuh API Key (${TOOLS_CATALOG.filter((t) => t.needKey).length})` },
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
          * Pengecekan <strong>Cek Semua Endpoint</strong> bersifat aman dan <strong>tidak memakan kuota</strong> API Key Anda.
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
                      {rowResult && (rowResult.state === 'error' || rowResult.state === 'limit') && rowResult.message && (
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

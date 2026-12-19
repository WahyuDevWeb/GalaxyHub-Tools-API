import { useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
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
import { TOOLS_CATALOG, type ToolDef } from '../data/toolsCatalog';
import { auth } from '../firebase';

interface ApiDocsViewProps {
  apiKey: string;
  authHeader: string;
  onRegenerateKey: () => void;
  onOpenTool: (tool: ToolDef) => void;
}

type CheckState = 'idle' | 'checking' | 'ok' | 'limit' | 'error';

interface EndpointCheckResult {
  state: CheckState;
  latencyMs?: number;
  httpStatus?: number;
  message?: string;
}

export function ApiDocsView({ apiKey, authHeader, onRegenerateKey, onOpenTool }: ApiDocsViewProps) {
  const [copied, setCopied] = useState(false);
  const [filter, setFilter] = useState<'all' | 'proxy' | 'ai'>('all');
  const [results, setResults] = useState<Record<string, EndpointCheckResult>>({});
  const [isCheckingAll, setIsCheckingAll] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [summaryBanner, setSummaryBanner] = useState<{
    checkedAt: string;
    total: number;
    ok: number;
    limit: number;
    error: number;
    issues: Array<{ id: string; name: string; endpoint: string; state: 'limit' | 'error'; message: string }>;
  } | null>(null);
  const abortRef = useRef(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://your-app.vercel.app';

  const apiEndpoints = TOOLS_CATALOG.filter(
    (t) => t.mode !== 'client' && (filter === 'all' || t.mode === filter)
  );

  const handleCopyKey = () => {
    navigator.clipboard?.writeText(apiKey).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const buildHeaders = async (json = false): Promise<Record<string, string>> => {
    const h: Record<string, string> = { 'X-Requested-With': 'GalaxyHub' };
    if (json) h['Content-Type'] = 'application/json';
    if (apiKey && apiKey.startsWith('glx_')) {
      h['x-api-key'] = apiKey;
    }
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

  const probeProxyEndpoint = async (ep: ToolDef, attempt = 0): Promise<EndpointCheckResult> => {
    const qs = new URLSearchParams();
    ep.params.forEach((p) => {
      if (p.defaultValue !== undefined && p.defaultValue !== '') {
        qs.set(p.name, p.defaultValue);
      }
    });
    const url = `${ep.endpoint || `/api/tools/proxy/${ep.proxyKey}`}?${qs.toString()}`;
    const t0 = performance.now();
    try {
      const headers = await buildHeaders(false);
      const resp = await fetch(url, {
        credentials: 'same-origin',
        headers,
        signal: AbortSignal.timeout(12_000),
      });
      const elapsed = Math.round(performance.now() - t0);
      let payload: Record<string, unknown> | null = null;
      try {
        payload = (await resp.json()) as Record<string, unknown>;
      } catch {
        payload = null;
      }

      if (resp.status === 429) {
        return {
          state: 'limit',
          httpStatus: 429,
          latencyMs: elapsed,
          message: String(payload?.error || 'Terkena batas rate limit (HTTP 429).'),
        };
      }

      if (!resp.ok || payload?.ok === false) {
        if (attempt === 0 && (resp.status >= 500 || resp.status === 401)) {
          await new Promise((r) => setTimeout(r, 450));
          return probeProxyEndpoint(ep, 1);
        }
        const errText = String(payload?.error || `HTTP ${resp.status} ${resp.statusText}`);
        const looksLimited = /429|rate.?limit|quota|too many/i.test(errText);
        return {
          state: looksLimited ? 'limit' : 'error',
          httpStatus: resp.status,
          latencyMs: elapsed,
          message: errText.slice(0, 140),
        };
      }

      const inner = payload?.data as Record<string, unknown> | undefined;
      if (inner && typeof inner === 'object' && typeof inner.code === 'number' && inner.code !== 0) {
        const msg = String(inner.msg || `Upstream code ${inner.code}`);
        const looksLimited = /limit|frequent|too many|second/i.test(msg);
        return {
          state: looksLimited ? 'limit' : 'error',
          httpStatus: resp.status,
          latencyMs: Number(payload?.latencyMs ?? elapsed),
          message: msg.slice(0, 140),
        };
      }

      return {
        state: 'ok',
        httpStatus: resp.status,
        latencyMs: Number(payload?.latencyMs ?? elapsed),
        message: 'Gratis & berfungsi normal',
      };
    } catch (err) {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 450));
        return probeProxyEndpoint(ep, 1);
      }
      const elapsed = Math.round(performance.now() - t0);
      const isTimeout = err instanceof Error && err.name === 'TimeoutError';
      return {
        state: 'error',
        latencyMs: elapsed,
        message: isTimeout ? 'Waktu habis (>12s) — server sumber lambat.' : (err instanceof Error ? err.message : 'Gagal terhubung.'),
      };
    }
  };

  const probeAiEngine = async (): Promise<EndpointCheckResult> => {
    const t0 = performance.now();
    try {
      const headers = await buildHeaders(true);
      const resp = await fetch('/api/ai/run', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({
          mode: 'chat',
          prompt: 'Balas tepat satu kata: OK',
        }),
        signal: AbortSignal.timeout(15_000),
      });
      const elapsed = Math.round(performance.now() - t0);
      const payload = (await resp.json().catch(() => null)) as Record<string, unknown> | null;

      if (resp.status === 429) {
        return {
          state: 'limit',
          httpStatus: 429,
          latencyMs: elapsed,
          message: String(payload?.error || 'Kuota AI terkena rate limit (HTTP 429).'),
        };
      }
      if (!resp.ok || payload?.ok === false) {
        const errText = String(payload?.error || `HTTP ${resp.status}`);
        const looksLimited = /429|rate.?limit|quota/i.test(errText);
        return {
          state: looksLimited ? 'limit' : 'error',
          httpStatus: resp.status,
          latencyMs: elapsed,
          message: errText.slice(0, 140),
        };
      }
      return {
        state: 'ok',
        httpStatus: resp.status,
        latencyMs: Number(payload?.latencyMs ?? elapsed),
        message: 'Engine Gemini aktif & merespons',
      };
    } catch (err) {
      const elapsed = Math.round(performance.now() - t0);
      return {
        state: 'error',
        latencyMs: elapsed,
        message: err instanceof Error ? err.message : 'Gagal menghubungi AI Studio API.',
      };
    }
  };

  const handleCheckSingle = async (ep: ToolDef) => {
    setResults((prev) => ({ ...prev, [ep.id]: { state: 'checking' } }));
    const res = ep.mode === 'ai' ? await probeAiEngine() : await probeProxyEndpoint(ep);
    setResults((prev) => ({ ...prev, [ep.id]: res }));
  };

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
    const proxyTargets = targets.filter((t) => t.mode === 'proxy');
    const aiTargets = targets.filter((t) => t.mode === 'ai');

    if (aiTargets.length > 0 && !abortRef.current) {
      const aiRes = await probeAiEngine();
      setResults((prev) => {
        const next = { ...prev };
        aiTargets.forEach((ep) => {
          next[ep.id] = aiRes;
          collected.set(ep.id, aiRes);
        });
        return next;
      });
      setProgress({ done: collected.size, total: targets.length });
    }

    const proxyCache = new Map<string, EndpointCheckResult>();
    const queue = [...proxyTargets];
    const concurrency = 3;

    const worker = async () => {
      while (queue.length > 0 && !abortRef.current) {
        const ep = queue.shift();
        if (!ep) break;

        const qsKey = `${ep.endpoint}?${ep.params.map((p) => `${p.name}=${p.defaultValue ?? ''}`).join('&')}`;
        let res: EndpointCheckResult;
        if (proxyCache.has(qsKey)) {
          res = proxyCache.get(qsKey)!;
        } else {
          res = await probeProxyEndpoint(ep);
          proxyCache.set(qsKey, res);
        }

        collected.set(ep.id, res);
        setResults((prev) => ({ ...prev, [ep.id]: res }));
        setProgress({ done: collected.size, total: targets.length });

        if (ep.proxyKey && /anime|manga|character/.test(ep.proxyKey)) {
          await new Promise((r) => setTimeout(r, 350));
        }
      }
    };

    await Promise.all(Array.from({ length: concurrency }, () => worker()));

    if (abortRef.current) {
      setResults((prev) => {
        const next = { ...prev };
        targets.forEach((ep) => {
          if (next[ep.id]?.state === 'checking') {
            next[ep.id] = { state: 'idle' };
          }
        });
        return next;
      });
    }

    let okCount = 0;
    let limitCount = 0;
    let errorCount = 0;
    const issues: Array<{ id: string; name: string; endpoint: string; state: 'limit' | 'error'; message: string }> = [];

    targets.forEach((ep) => {
      const r = collected.get(ep.id);
      if (!r) return;
      if (r.state === 'ok') okCount += 1;
      else if (r.state === 'limit') {
        limitCount += 1;
        issues.push({
          id: ep.id,
          name: ep.name,
          endpoint: ep.endpoint || '',
          state: 'limit',
          message: r.message || 'Rate limit terdeteksi',
        });
      } else if (r.state === 'error') {
        errorCount += 1;
        issues.push({
          id: ep.id,
          name: ep.name,
          endpoint: ep.endpoint || '',
          state: 'error',
          message: r.message || 'Endpoint gagal merespons',
        });
      }
    });

    setSummaryBanner({
      checkedAt: new Date().toLocaleTimeString('id-ID'),
      total: collected.size,
      ok: okCount,
      limit: limitCount,
      error: errorCount,
      issues,
    });
    setIsCheckingAll(false);
  };

  const renderStatusBadge = (ep: ToolDef) => {
    const r = results[ep.id];
    if (!r || r.state === 'idle') {
      return <span className="font-mono text-[11px] text-[#77746D]">Belum dicek</span>;
    }
    if (r.state === 'checking') {
      return (
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#0A0A0A]">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>Cek...</span>
        </span>
      );
    }
    if (r.state === 'ok') {
      return (
        <span
          title={r.message}
          className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#0F7B53] text-white border border-[#0A0A0A] font-mono text-[11px] font-bold"
        >
          <CheckCircle2 className="w-3 h-3" />
          <span>OK · {r.latencyMs ?? 0}ms</span>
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
          REST API MANUAL
        </div>
        <h2 className="font-display text-3xl sm:text-4xl text-[#0A0A0A]">
          Dokumentasi Endpoint &amp; API Key
        </h2>
        <p className="text-sm text-[#52504A] max-w-2xl leading-relaxed font-medium">
          Panggil seluruh endpoint publik gratis dan AI Studio langsung dari bot WhatsApp, Telegram, website, atau skrip backend memakai API key pribadi Anda.
        </p>
      </div>

      {/* Personal API Key Dossier */}
      <div className="manga-panel screentone-light p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0 bg-[#FFFFFF] border-2 border-[#0A0A0A] px-4 py-3 flex-1">
          <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#D61F26]">
            <KeyRound className="w-3.5 h-3.5" />
            <span>API KEY PRIBADI · BASE URL: {origin}</span>
          </div>
          <code className="block font-mono text-sm sm:text-lg font-bold text-[#0A0A0A] break-all">
            {apiKey}
          </code>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyKey}
            className="manga-btn-ink px-4 py-2.5 text-xs inline-flex items-center gap-2 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Disalin' : 'Salin Key'}</span>
          </button>
          <button
            type="button"
            onClick={onRegenerateKey}
            className="manga-btn-paper px-4 py-2.5 text-xs inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Rotasi</span>
          </button>
        </div>
      </div>

      {/* Filter + Check All Endpoints */}
      <div className="flex items-center gap-2.5 flex-wrap">
        {[
          { id: 'all', label: 'Semua Endpoint' },
          { id: 'proxy', label: 'Public Proxy API' },
          { id: 'ai', label: 'AI Studio API' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            disabled={isCheckingAll}
            onClick={() => setFilter(item.id as 'all' | 'proxy' | 'ai')}
            className={`px-4 py-2 text-xs font-bold cursor-pointer whitespace-nowrap transition-all disabled:opacity-60 ${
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
              <span>
                Hentikan ({progress.done}/{progress.total})
              </span>
            </>
          ) : (
            <>
              <Activity className="w-3.5 h-3.5" />
              <span>Cek Semua Endpoint</span>
            </>
          )}
        </button>
      </div>

      {/* Live Health Check Alert Banner */}
      {summaryBanner && (
        <div
          role="alert"
          className={`border-[3px] border-[#0A0A0A] shadow-[6px_6px_0px_#0A0A0A] p-5 space-y-3 ${
            summaryBanner.issues.length === 0 ? 'bg-[#FFFFFF] text-[#0A0A0A]' : 'bg-[#0A0A0A] text-[#FAF8F3]'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 font-display text-base sm:text-lg">
              {summaryBanner.issues.length === 0 ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-[#0F7B53] shrink-0" />
                  <span>Semua Endpoint Berfungsi Normal &amp; Gratis</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-5 h-5 text-[#D61F26] shrink-0" />
                  <span>Ditemukan {summaryBanner.issues.length} Endpoint Bermasalah / Terkena Limit</span>
                </>
              )}
            </div>
            <span className="font-mono text-[11px] opacity-75">
              Dicek pukul {summaryBanner.checkedAt}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs font-bold">
            <span className="px-2.5 py-1 bg-[#0F7B53] text-white border border-[#0A0A0A]">
              OK: {summaryBanner.ok}
            </span>
            <span className="px-2.5 py-1 bg-[#ECEAE3] text-[#0A0A0A] border border-[#0A0A0A]">
              Limit: {summaryBanner.limit}
            </span>
            <span className="px-2.5 py-1 bg-[#D61F26] text-white border border-[#0A0A0A]">
              Error: {summaryBanner.error}
            </span>
            <span className="opacity-75">dari {summaryBanner.total} endpoint</span>
          </div>

          {summaryBanner.issues.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-white/20 max-h-56 overflow-y-auto pr-1">
              {summaryBanner.issues.map((issue) => (
                <div
                  key={issue.id}
                  className="text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1 bg-[#1A1A1A] px-3 py-2 border border-white/20"
                >
                  <div className="min-w-0">
                    <span
                      className={`inline-block mr-2 px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                        issue.state === 'limit' ? 'bg-[#ECEAE3] text-[#0A0A0A]' : 'bg-[#D61F26] text-white'
                      }`}
                    >
                      {issue.state === 'limit' ? 'LIMIT' : 'ERROR'}
                    </span>
                    <strong className="text-white">{issue.name}</strong>{' '}
                    <span className="font-mono text-[11px] text-[#D6D3C9]">{issue.endpoint}</span>
                  </div>
                  <span
                    className="font-mono text-[11px] text-[#FF8C8C] shrink-0 sm:max-w-[320px] truncate"
                    title={issue.message}
                  >
                    {issue.message}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* High-contrast Manga Ledger Table */}
      <div className="manga-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#0A0A0A] text-xs font-mono text-[#FAF8F3] border-b-2 border-[#0A0A0A]">
              <tr>
                <th className="py-3 px-4 text-left font-bold">METHOD</th>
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
                    <td className="py-3 px-4 font-mono text-xs font-bold whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 border border-[#0A0A0A] ${
                          ep.method === 'POST' ? 'bg-[#D61F26] text-white' : 'bg-[#0A0A0A] text-[#FAF8F3]'
                        }`}
                      >
                        {ep.method || 'GET'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#0A0A0A] whitespace-nowrap">
                      {ep.endpoint}
                    </td>
                    <td className="py-3 px-4 font-bold text-[#0A0A0A] whitespace-nowrap">
                      <div>{ep.name}</div>
                      {rowResult && (rowResult.state === 'error' || rowResult.state === 'limit') && rowResult.message && (
                        <div
                          className="font-mono text-[10px] font-normal text-[#D61F26] max-w-[260px] truncate mt-0.5"
                          title={rowResult.message}
                        >
                          {rowResult.message}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">{renderStatusBadge(ep)}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCheckSingle(ep)}
                          disabled={rowResult?.state === 'checking'}
                          className="manga-btn-paper px-2.5 py-1 text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          title="Cek status endpoint ini"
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

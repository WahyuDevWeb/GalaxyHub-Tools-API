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

  const buildHeaders = (json = false): Record<string, string> => {
    const h: Record<string, string> = { 'X-Requested-With': 'GalaxyHub' };
    if (json) h['Content-Type'] = 'application/json';
    if (authHeader) h.Authorization = authHeader;
    return h;
  };

  const probeProxyEndpoint = async (ep: ToolDef): Promise<EndpointCheckResult> => {
    const qs = new URLSearchParams();
    ep.params.forEach((p) => {
      if (p.defaultValue !== undefined && p.defaultValue !== '') {
        qs.set(p.name, p.defaultValue);
      }
    });
    const url = `${ep.endpoint || `/api/tools/proxy/${ep.proxyKey}`}?${qs.toString()}`;
    const t0 = performance.now();
    try {
      const resp = await fetch(url, {
        credentials: 'same-origin',
        headers: buildHeaders(false),
        signal: AbortSignal.timeout(11_000),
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
        const errText = String(payload?.error || `HTTP ${resp.status} ${resp.statusText}`);
        const looksLimited = /429|rate.?limit|quota|too many/i.test(errText);
        return {
          state: looksLimited ? 'limit' : 'error',
          httpStatus: resp.status,
          latencyMs: elapsed,
          message: errText.slice(0, 140),
        };
      }

      // Detect upstream API soft-errors (e.g. TikWM code -1 or limit message)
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
      const elapsed = Math.round(performance.now() - t0);
      const isTimeout = err instanceof Error && err.name === 'TimeoutError';
      return {
        state: 'error',
        latencyMs: elapsed,
        message: isTimeout ? 'Waktu habis (>11s) — server sumber lambat.' : (err instanceof Error ? err.message : 'Gagal terhubung.'),
      };
    }
  };

  const probeAiEngine = async (): Promise<EndpointCheckResult> => {
    const t0 = performance.now();
    try {
      const resp = await fetch('/api/ai/run', {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildHeaders(true),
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

    // Mark all visible rows as checking initially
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

    // Run 1 real lightweight probe for shared AI engine so we verify cleanly without burning 8x quota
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

    // Check proxy endpoints with gentle concurrency (3 at a time) to avoid false 429 bursts
    const proxyCache = new Map<string, EndpointCheckResult>();
    const queue = [...proxyTargets];
    const concurrency = 3;

    const worker = async () => {
      while (queue.length > 0 && !abortRef.current) {
        const ep = queue.shift();
        if (!ep) break;

        // Reuse identical endpoint+params result within same check run (e.g. TikTok Video & Audio)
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

        // Slight pause if Jikan/public API to stay polite
        if (ep.proxyKey && /anime|manga|character/.test(ep.proxyKey)) {
          await new Promise((r) => setTimeout(r, 350));
        }
      }
    };

    await Promise.all(Array.from({ length: concurrency }, () => worker()));

    // Reset any unfinished rows if stopped manually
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

    // Build honest summary alert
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
      return <span className="font-mono text-[11px] text-[#8E8A80]">Belum dicek</span>;
    }
    if (r.state === 'checking') {
      return (
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#FFC93C]">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>Cek...</span>
        </span>
      );
    }
    if (r.state === 'ok') {
      return (
        <span
          title={r.message}
          className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#10B981] text-[#0B0B10] border border-[#0B0B10] font-mono text-[11px] font-bold"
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
          className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#FFC93C] text-[#0B0B10] border border-[#0B0B10] font-mono text-[11px] font-bold"
        >
          <AlertTriangle className="w-3 h-3" />
          <span>LIMIT</span>
        </span>
      );
    }
    return (
      <span
        title={r.message}
        className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#FF4D4D] text-white border border-[#0B0B10] font-mono text-[11px] font-bold"
      >
        <ShieldAlert className="w-3 h-3" />
        <span>ERROR</span>
      </span>
    );
  };

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <div className="inline-block bg-[#FFC93C] text-[#0B0B10] border-2 border-[#0B0B10] px-2.5 py-0.5 font-mono text-[11px] font-bold shadow-[2px_2px_0px_#0B0B10]">
          REST API MANUAL
        </div>
        <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F6EFE2]">
          Dokumentasi Endpoint &amp; API Key
        </h2>
        <p className="text-sm text-[#D8CEBB] max-w-2xl leading-relaxed">
          Panggil seluruh endpoint publik gratis dan AI Studio langsung dari bot WhatsApp, Telegram, website, atau skrip backend memakai API key pribadi Anda.
        </p>
      </div>

      {/* Bold Cream Personal API Key Plate */}
      <div className="comic-panel-cream halftone-light p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#2D6BFF]">
            <KeyRound className="w-3.5 h-3.5" />
            <span>API KEY PRIBADI · BASE URL: {origin}</span>
          </div>
          <code className="block font-mono text-sm sm:text-lg font-bold text-[#0B0B10] break-all">
            {apiKey}
          </code>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyKey}
            className="comic-btn-gold px-4 py-2 text-xs inline-flex items-center gap-2 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Disalin' : 'Salin Key'}</span>
          </button>
          <button
            type="button"
            onClick={onRegenerateKey}
            className="comic-btn-dark px-4 py-2 text-xs inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Rotasi</span>
          </button>
        </div>
      </div>

      {/* Segmented filter + Check All Endpoints CTA */}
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
              filter === item.id ? 'comic-btn-gold' : 'comic-btn-dark'
            }`}
          >
            {item.label}
          </button>
        ))}

        <button
          type="button"
          onClick={handleCheckAll}
          className={`px-4 py-2 text-xs font-bold cursor-pointer whitespace-nowrap inline-flex items-center gap-2 ${
            isCheckingAll ? 'comic-btn-dark border-[#FF4D4D]' : 'comic-btn-cobalt'
          }`}
        >
          {isCheckingAll ? (
            <>
              <Square className="w-3.5 h-3.5 text-[#FF4D4D] fill-[#FF4D4D]" />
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

      {/* Live Health Check Notification Banner */}
      {summaryBanner && (
        <div
          role="alert"
          className={`border-[3px] border-[#0B0B10] shadow-[6px_6px_0px_#0B0B10] p-5 space-y-3 ${
            summaryBanner.issues.length === 0
              ? 'bg-[#0F2F24] text-[#ECFDF5]'
              : 'bg-[#2B1418] text-[#FFF1F2]'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 font-display text-lg font-extrabold">
              {summaryBanner.issues.length === 0 ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" />
                  <span>Semua Endpoint Berfungsi Normal &amp; Gratis</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-5 h-5 text-[#FFC93C] shrink-0" />
                  <span>Ditemukan {summaryBanner.issues.length} Endpoint Bermasalah / Terkena Limit</span>
                </>
              )}
            </div>
            <span className="font-mono text-[11px] opacity-80">
              Dicek pukul {summaryBanner.checkedAt}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs font-bold">
            <span className="px-2.5 py-1 bg-[#10B981] text-[#0B0B10] border border-[#0B0B10]">
              OK: {summaryBanner.ok}
            </span>
            <span className="px-2.5 py-1 bg-[#FFC93C] text-[#0B0B10] border border-[#0B0B10]">
              Limit: {summaryBanner.limit}
            </span>
            <span className="px-2.5 py-1 bg-[#FF4D4D] text-white border border-[#0B0B10]">
              Error: {summaryBanner.error}
            </span>
            <span className="opacity-80">dari {summaryBanner.total} endpoint</span>
          </div>

          {summaryBanner.issues.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-white/15 max-h-56 overflow-y-auto pr-1">
              {summaryBanner.issues.map((issue) => (
                <div
                  key={issue.id}
                  className="text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1 bg-[#0B0B10]/65 px-3 py-2 border border-white/15"
                >
                  <div className="min-w-0">
                    <span
                      className={`inline-block mr-2 px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                        issue.state === 'limit'
                          ? 'bg-[#FFC93C] text-[#0B0B10]'
                          : 'bg-[#FF4D4D] text-white'
                      }`}
                    >
                      {issue.state === 'limit' ? 'LIMIT' : 'ERROR'}
                    </span>
                    <strong className="text-white">{issue.name}</strong>{' '}
                    <span className="font-mono text-[11px] text-[#D8CEBB]">{issue.endpoint}</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#FFC93C] shrink-0 sm:max-w-[320px] truncate" title={issue.message}>
                    {issue.message}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* High-contrast comic endpoints ledger */}
      <div className="comic-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#0B0B10] text-xs font-mono text-[#FFC93C] border-b-2 border-[#FFC93C]">
              <tr>
                <th className="py-3 px-4 text-left font-bold">METHOD</th>
                <th className="py-3 px-4 text-left font-bold">ENDPOINT</th>
                <th className="py-3 px-4 text-left font-bold">NAMA TOOL</th>
                <th className="py-3 px-4 text-left font-bold">STATUS</th>
                <th className="py-3 px-4 text-right font-bold">AKSI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A2D42]">
              {apiEndpoints.map((ep) => {
                const rowResult = results[ep.id];
                return (
                  <tr key={ep.id} className="hover:bg-[#1D2032] transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-bold whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 border border-[#0B0B10] ${
                          ep.method === 'POST'
                            ? 'bg-[#FF4D4D] text-white'
                            : 'bg-[#2D6BFF] text-white'
                        }`}
                      >
                        {ep.method || 'GET'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#F6EFE2] whitespace-nowrap">
                      {ep.endpoint}
                    </td>
                    <td className="py-3 px-4 font-semibold text-white whitespace-nowrap">
                      <div>{ep.name}</div>
                      {rowResult && (rowResult.state === 'error' || rowResult.state === 'limit') && rowResult.message && (
                        <div className="font-mono text-[10px] font-normal text-[#FFC93C] max-w-[260px] truncate mt-0.5" title={rowResult.message}>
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
                          className="comic-btn-dark px-2.5 py-1 text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          title="Cek status endpoint ini"
                        >
                          <RefreshCw className={`w-3 h-3 ${rowResult?.state === 'checking' ? 'animate-spin' : ''}`} />
                          <span>Cek</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenTool(ep)}
                          className="comic-btn-gold px-3 py-1 text-xs inline-flex items-center gap-1 cursor-pointer"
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

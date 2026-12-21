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
  onRegenerateKey: () => void;
  onSaveCustomKey?: (customKey: string) => Promise<void>;
  onOpenTool: (tool: ToolDef) => void;
  onOpenTopUp?: () => void;
}

type CheckState = 'idle' | 'checking' | 'ok' | 'limit' | 'error';

interface EndpointCheckResult {
  state: CheckState;
  latencyMs?: number;
  httpStatus?: number;
  message?: string;
}

export function ApiDocsView({
  apiKey,
  authHeader,
  tools,
  isAdmin = false,
  globalKeyReady = false,
  limitBalance = 0,
  onRegenerateKey,
  onSaveCustomKey,
  onOpenTool,
  onOpenTopUp,
}: ApiDocsViewProps) {
  const [copied, setCopied] = useState(false);
  const [editingKey, setEditingKey] = useState(false);
  const [customKeyDraft, setCustomKeyDraft] = useState('');
  const [savingCustom, setSavingCustom] = useState(false);
  const [keyFeedback, setKeyFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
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

  const handleCopyKey = () => {
    navigator.clipboard?.writeText(apiKey).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleCustomKeySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveCustomKey) return;
    setSavingCustom(true);
    setKeyFeedback(null);
    try {
      await onSaveCustomKey(customKeyDraft.trim());
      setKeyFeedback({ type: 'ok', text: 'API Key bot pribadi berhasil diperbarui!' });
      setEditingKey(false);
      setCustomKeyDraft('');
    } catch (err) {
      setKeyFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengubah API Key pribadi.',
      });
    } finally {
      setSavingCustom(false);
    }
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
    qs.set('probe', '1');
    ep.params.forEach((p) => {
      if (p.defaultValue !== undefined && p.defaultValue !== '') {
        qs.set(p.name, p.defaultValue);
      }
    });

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

      if (
        (resp.status === 429 || payload?.code === 'RATE_LIMIT') &&
        retryCount < 1 &&
        !abortRef.current
      ) {
        await sleep(1500);
        return probeEndpoint(ep, retryCount + 1);
      }

      if (resp.status === 429 || payload?.code === 'RATE_LIMIT') {
        return {
          state: 'limit',
          httpStatus: 429,
          latencyMs: elapsed,
          message: String(payload?.error || 'Rate-limit sementara server.'),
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
        message: 'Normal & aktif',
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

    abortRef.current = false;
    setIsCheckingAll(true);
    setSummaryBanner(null);

    const targets = [...visibleTools];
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
        await sleep(300);
      }
    }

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
    });
    setIsCheckingAll(false);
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
        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#0F7B53] text-white border border-[#0A0A0A] font-mono text-[11px] font-bold">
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
      <div className="space-y-2 border-b-[3px] border-[#0A0A0A] pb-5">
        <div className="inline-block manga-stamp px-2.5 py-0.5 text-[10px]">
          DOKUMENTASI REST API · {tools.length} ENDPOINT
        </div>
        <h2 className="font-display text-3xl sm:text-4xl text-[#0A0A0A]">
          Katalog Lengkap api.nexadev.my.id
        </h2>
        <p className="text-sm text-[#52504A] max-w-2xl leading-relaxed font-medium">
          Seluruh {tools.length} endpoint aktif ({freeCount} gratis publik &amp; {keyCount} terhubung satu jalur API Key NexaDev <span className="font-mono font-bold text-[#0A0A0A]">/home</span>).
        </p>
      </div>

      {/* Bot API Key (Freely Customizable) + One-Path Nexa Status */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 manga-panel bg-[#FFFFFF] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#0A0A0A]">
                <Bot className="w-4 h-4" />
                <span>API Key Bot Pribadi (Bebas Ubah)</span>
              </div>
              <span className="font-mono text-[11px] text-[#0F7B53] font-bold">
                {isAdmin ? 'Unlimited' : `Sisa Limit: ${limitBalance.toLocaleString('id-ID')}`}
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

            {keyFeedback && (
              <div
                className={`text-xs font-bold px-3 py-2 border-2 border-[#0A0A0A] ${
                  keyFeedback.type === 'ok' ? 'bg-[#E9F7F1] text-[#0F7B53]' : 'bg-[#D61F26] text-white'
                }`}
              >
                {keyFeedback.text}
              </div>
            )}

            {editingKey && onSaveCustomKey && (
              <form onSubmit={handleCustomKeySubmit} className="flex flex-col sm:flex-row gap-2 pt-1">
                <input
                  type="text"
                  value={customKeyDraft}
                  onChange={(e) => setCustomKeyDraft(e.target.value)}
                  placeholder="Contoh: WahyuBot_2026 (8-64 karakter)"
                  className="manga-input flex-1 px-3 py-2 font-mono text-xs"
                  required
                />
                <button
                  type="submit"
                  disabled={savingCustom}
                  className="manga-btn-crimson px-4 py-2 text-xs cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {savingCustom ? 'Menyimpan...' : 'Simpan Custom'}
                </button>
              </form>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopyKey}
              className="manga-btn-ink px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Disalin' : 'Salin Key'}</span>
            </button>
            {onSaveCustomKey && (
              <button
                type="button"
                onClick={() => {
                  setEditingKey((v) => !v);
                  setKeyFeedback(null);
                  setCustomKeyDraft(apiKey);
                }}
                className="manga-btn-paper px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{editingKey ? 'Batal Ubah' : 'Ubah Custom Key'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onRegenerateKey}
              className="manga-btn-paper px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Acak Key</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 manga-panel-ink p-5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-mono text-[11px] font-bold text-[#FF6B6B]">
              <KeyRound className="w-4 h-4" />
              <span>JALUR API KEY NEXADEV</span>
            </div>
            <div className="font-display text-lg text-[#FAF8F3]">
              {globalKeyReady ? 'Satu Jalur Terhubung (Admin)' : 'Menunggu Admin'}
            </div>
            <p className="text-xs text-[#DCDAD2] leading-relaxed">
              Anda <strong>tidak perlu</strong> daftar atau mengambil API Key di <span className="font-mono">api.nexadev.my.id/home</span>. Seluruh {keyCount} endpoint ber-key otomatis memakai 1 API Key yang disediakan Admin.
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
        </div>
      </div>

      {/* Filter & Check All */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          {[
            { id: 'all', label: `Semua (${tools.length})` },
            { id: 'free', label: `Gratis (${freeCount})` },
            { id: 'key', label: `Key Nexa (${keyCount})` },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterMode(f.id as 'all' | 'free' | 'key')}
              className={`px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                filterMode === f.id ? 'manga-btn-ink' : 'manga-btn-paper'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleCheckAll}
          className={`px-5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap inline-flex items-center gap-2 ${
            isCheckingAll
              ? 'manga-btn-paper border-[#D61F26] text-[#D61F26]'
              : 'manga-btn-crimson'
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
              <span>Cek Semua ({visibleTools.length})</span>
            </>
          )}
        </button>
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
                          <div className="font-mono text-[10px] font-normal text-[#D61F26] max-w-[260px] truncate mt-0.5">
                            {rowResult.message}
                          </div>
                        )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {ep.needKey ? (
                        <span className="px-2 py-0.5 bg-[#D61F26] text-white border border-[#0A0A0A] font-mono text-[10px] font-bold">
                          KEY NEXA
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
                        <button
                          type="button"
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

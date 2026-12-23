import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bookmark,
  Check,
  Code2,
  Copy,
  Download,
  Play,
  X,
} from 'lucide-react';
import type { ToolDef } from '../data/toolsCatalog';
import { AutoDismissAlert } from './AutoDismissAlert';

interface ToolRunnerModalProps {
  tool: ToolDef | null;
  apiKey: string;
  authHeader: string;
  isAdmin?: boolean;
  limitBalance?: number;
  isFavorite: boolean;
  onToggleFavorite: (toolId: string) => void;
  onClose: () => void;
  onLimitUpdated?: (remaining: number, deducted?: boolean, version?: number) => void;
  onOpenTopUp?: () => void;
  onLogUsage: (entry: {
    toolId: string;
    toolName: string;
    category: string;
    status: 'ok' | 'error';
    latencyMs: number;
  }) => void;
}

type RunnerTab = 'run' | 'snippet';

interface MediaOutput {
  url: string;
  contentType: string;
  outputType: string;
  byteLength: number;
}

function buildSnippets(tool: ToolDef, params: Record<string, string>, apiKey: string) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://your-app.vercel.app';
  const safeKey = apiKey || 'YOUR_API_KEY';

  const qs = new URLSearchParams();
  qs.set('id', tool.id);
  tool.params.forEach((p) => {
    const val = (params[p.name] || '').trim();
    if (val) qs.set(p.name, val);
  });
  qs.set('apikey', safeKey);
  const proxyUrl = `${origin}/api/gateway/proxy?${qs.toString()}`;

  return {
    curl: `curl "${proxyUrl}"`,
    js: `const res = await fetch("${proxyUrl}");\nconst data = await res.json();\nconsole.log(data);`,
    python: `import requests\n\nres = requests.get("${proxyUrl}")\nprint(res.json())`,
    php: `<?php\n$response = file_get_contents("${proxyUrl}");\necho $response;`,
  };
}

export function ToolRunnerModal({
  tool,
  apiKey,
  authHeader,
  isAdmin = false,
  limitBalance = 0,
  isFavorite,
  onToggleFavorite,
  onClose,
  onLimitUpdated,
  onOpenTopUp,
  onLogUsage,
}: ToolRunnerModalProps) {
  const [params, setParams] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<RunnerTab>('run');
  const [snippetLang, setSnippetLang] = useState<'curl' | 'js' | 'python' | 'php'>('curl');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [apiData, setApiData] = useState<unknown>(null);
  const [media, setMedia] = useState<MediaOutput | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const bodyScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!tool) return;
    const defaults: Record<string, string> = {};
    tool.params.forEach((p) => {
      defaults[p.name] = p.defaultValue ?? '';
    });
    setParams(defaults);
    setTab('run');
    setError('');
    setApiData(null);
    setMedia(null);
    setLatencyMs(null);
    bodyScrollRef.current?.scrollTo({ top: 0 });
  }, [tool]);

  useEffect(() => {
    if (!tool) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tool, onClose]);

  const copyText = (text: string, id: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(id);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleRun = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!tool) return;
    setLoading(true);
    setError('');
    setApiData(null);
    setMedia(null);
    const t0 = performance.now();

    try {
      const qs = new URLSearchParams();
      qs.set('id', tool.id);
      tool.params.forEach((p) => {
        const val = (params[p.name] || '').trim();
        if (val !== '') qs.set(p.name, val);
      });

      const headers: Record<string, string> = { 'X-Requested-With': 'GalaxyHub' };
      if (authHeader) headers.Authorization = authHeader;
      if (apiKey && apiKey.startsWith('glx_')) headers['x-api-key'] = apiKey;

      const resp = await fetch(`/api/gateway/proxy?${qs.toString()}`, {
        credentials: 'same-origin',
        headers,
      });
      const json = await resp.json().catch(() => ({}));
      const elapsed = Math.round(performance.now() - t0);
      setLatencyMs(json.latencyMs ?? elapsed);

      if (typeof json.remainingLimit === 'number') {
        const deducted =
          resp.ok &&
          json.ok !== false &&
          Boolean(json.limitDeducted ?? !json.probed);
        onLimitUpdated?.(
          json.remainingLimit,
          deducted,
          typeof json.limitVersion === 'number' ? json.limitVersion : undefined
        );
      }

      if (!resp.ok || json.ok === false) {
        setError(json.error || `Gagal menjalankan endpoint (HTTP ${resp.status}).`);
        onLogUsage({
          toolId: tool.id,
          toolName: tool.name,
          category: tool.category,
          status: 'error',
          latencyMs: elapsed,
        });
        return;
      }

      if (json.media) {
        setMedia(json.media as MediaOutput);
      } else {
        setApiData(json.data);
      }

      onLogUsage({
        toolId: tool.id,
        toolName: tool.name,
        category: tool.category,
        status: 'ok',
        latencyMs: json.latencyMs ?? elapsed,
      });
    } catch {
      const elapsed = Math.round(performance.now() - t0);
      setError('Gagal menghubungi server. Periksa koneksi Anda.');
      onLogUsage({
        toolId: tool.id,
        toolName: tool.name,
        category: tool.category,
        status: 'error',
        latencyMs: elapsed,
      });
    } finally {
      setLoading(false);
    }
  };

  const snippets = useMemo(
    () => (tool ? buildSnippets(tool, params, apiKey) : null),
    [tool, params, apiKey]
  );

  const jsonString = useMemo(() => {
    if (apiData === null || apiData === undefined) return '';
    if (typeof apiData === 'string') return apiData;
    try {
      return JSON.stringify(apiData, null, 2);
    } catch {
      return String(apiData);
    }
  }, [apiData]);

  return (
    <AnimatePresence>
      {tool && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
          className="fixed inset-0 z-40 bg-[#0A0A0A]/82 flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 460, damping: 34, mass: 0.72 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[90vh] flex flex-col manga-panel bg-[#FAF8F3] overflow-hidden will-change-transform"
          >
            {/* Header */}
            <div className="bg-[#0A0A0A] text-[#FAF8F3] px-5 sm:px-6 py-4 flex items-start justify-between gap-4 border-b-[3px] border-[#0A0A0A] shrink-0">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-bold">
                  <span className="px-2 py-0.5 bg-[#D61F26] text-white">
                    {tool.method}
                  </span>
                  <span className="text-[#DCDAD2] uppercase">{tool.folder}</span>
                  <span className="text-[#FF6B6B] break-all">{tool.upstreamPath}</span>
                </div>
                <h2 className="font-display text-xl sm:text-2xl text-[#FAF8F3] leading-snug break-words">
                  {tool.name}
                </h2>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.84, rotate: -12 }}
                  onClick={() => onToggleFavorite(tool.id)}
                  aria-label={isFavorite ? 'Hapus dari favorit' : 'Simpan ke favorit'}
                  className={`p-2 border-2 transition-colors cursor-pointer ${
                    isFavorite
                      ? 'bg-[#D61F26] border-white text-white'
                      : 'bg-transparent border-white/40 text-white hover:border-white'
                  }`}
                >
                  <Bookmark className={`w-4 h-4 ${isFavorite ? 'fill-white' : ''}`} />
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={onClose}
                  aria-label="Tutup modal"
                  className="p-2 border-2 border-white/40 text-white hover:bg-[#D61F26] hover:border-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </motion.button>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3 bg-[#ECEAE3] border-b-2 border-[#0A0A0A] shrink-0">
              <div className="flex items-center gap-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => setTab('run')}
                  className={`px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    tab === 'run' ? 'manga-btn-ink' : 'manga-btn-paper'
                  }`}
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Jalankan</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => setTab('snippet')}
                  className={`px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    tab === 'snippet' ? 'manga-btn-ink' : 'manga-btn-paper'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>Kode Bot / API</span>
                </motion.button>
              </div>

              <span className="font-mono text-[11px] font-bold text-[#0F7B53] whitespace-nowrap tabular-nums">
                {isAdmin
                  ? `Limit Server: ${limitBalance.toLocaleString('id-ID')}`
                  : `Sisa Limit: ${limitBalance.toLocaleString('id-ID')}`}
              </span>
            </div>

            {/* Scrollable Body */}
            <div ref={bodyScrollRef} className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
              <p className="text-xs sm:text-sm text-[#35332E] leading-relaxed font-medium bg-[#FFFFFF] border-2 border-[#0A0A0A] p-3.5">
                {tool.description}
              </p>

              {tab === 'run' ? (
                <div className="space-y-5">
                  <form onSubmit={handleRun} className="space-y-3.5">
                    {tool.params.length === 0 ? (
                      <div className="font-mono text-xs text-[#52504A] bg-[#FFFFFF] border-2 border-dashed border-[#0A0A0A] px-3.5 py-3">
                        Endpoint ini tidak memerlukan parameter tambahan. Langsung tekan <strong>Jalankan Endpoint</strong>.
                      </div>
                    ) : (
                      tool.params.map((p) => (
                        <div key={p.name} className="space-y-1">
                          <label
                            htmlFor={`param-${p.name}`}
                            className="flex items-center justify-between text-xs font-bold text-[#0A0A0A]"
                          >
                            <span>
                              {p.label}{' '}
                              <code className="font-mono text-[11px] text-[#D61F26]">({p.name})</code>
                            </span>
                            {p.required && (
                              <span className="font-mono text-[10px] text-[#D61F26]">WAJIB</span>
                            )}
                          </label>
                          <input
                            id={`param-${p.name}`}
                            type={p.type === 'number' ? 'text' : p.type}
                            value={params[p.name] ?? ''}
                            onChange={(e) =>
                              setParams((prev) => ({ ...prev, [p.name]: e.target.value }))
                            }
                            placeholder={p.placeholder || p.name}
                            className="manga-input w-full px-3.5 py-2.5 text-sm font-medium"
                          />
                        </div>
                      ))
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <motion.button
                        type="submit"
                        whileTap={{ scale: 0.95 }}
                        disabled={loading}
                        className="manga-btn-crimson px-6 py-2.5 text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        <Play className="w-4 h-4" />
                        <span>{loading ? 'Memanggil endpoint...' : 'Jalankan Endpoint'}</span>
                      </motion.button>
                      {latencyMs !== null && (
                        <motion.span
                          initial={{ scale: 0.85, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          className="font-mono text-xs font-bold text-[#0A0A0A] bg-[#FFFFFF] border-2 border-[#0A0A0A] px-2.5 py-1.5"
                        >
                          {latencyMs} ms
                        </motion.span>
                      )}
                    </div>
                  </form>

                  <AutoDismissAlert
                    show={Boolean(error)}
                    messageKey={error}
                    variant="err"
                    durationMs={!isAdmin && limitBalance <= 0 && onOpenTopUp ? 9000 : 6000}
                    onDismiss={() => setError('')}
                  >
                    <div className="space-y-2">
                      <div>{error}</div>
                      {!isAdmin && limitBalance <= 0 && onOpenTopUp && (
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.95 }}
                          onClick={() => {
                            onClose();
                            onOpenTopUp();
                          }}
                          className="bg-white text-[#0A0A0A] border-2 border-[#0A0A0A] px-3.5 py-1.5 text-xs font-bold cursor-pointer"
                        >
                          Isi Ulang Limit (TopUp)
                        </motion.button>
                      )}
                    </div>
                  </AutoDismissAlert>

                  {/* Binary Media Result */}
                  {media && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="bg-[#FFFFFF] border-2 border-[#0A0A0A] p-4 shadow-[4px_4px_0px_#0A0A0A] space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-mono font-bold">
                        <span className="text-[#0F7B53]">HASIL MEDIA · {media.contentType}</span>
                        <a
                          href={media.url}
                          download={`galaxyhub-${tool.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="manga-btn-ink px-3 py-1 text-[11px] inline-flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" />
                          <span>Unduh</span>
                        </a>
                      </div>

                      {media.contentType.startsWith('image/') && (
                        <img
                          src={media.url}
                          alt={tool.name}
                          className="max-h-[420px] w-auto mx-auto border-2 border-[#0A0A0A] bg-[#FAF8F3]"
                        />
                      )}
                      {media.contentType.startsWith('video/') && (
                        <video
                          src={media.url}
                          controls
                          className="w-full max-h-[420px] border-2 border-[#0A0A0A] bg-[#0A0A0A]"
                        />
                      )}
                      {media.contentType.startsWith('audio/') && (
                        <audio src={media.url} controls className="w-full" />
                      )}
                    </motion.div>
                  )}

                  {/* JSON / Text Result */}
                  {jsonString && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="bg-[#0A0A0A] border-2 border-[#0A0A0A] shadow-[4px_4px_0px_#D61F26] overflow-hidden"
                    >
                      <div className="px-4 py-2 border-b border-white/20 flex items-center justify-between text-xs font-mono font-bold text-[#FAF8F3]">
                        <span>RESPONSE JSON</span>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.92 }}
                          onClick={() => copyText(jsonString, 'json-out')}
                          className="px-2.5 py-1 bg-[#FAF8F3] text-[#0A0A0A] text-[11px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedKey === 'json-out' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedKey === 'json-out' ? 'Disalin' : 'Salin JSON'}</span>
                        </motion.button>
                      </div>
                      <pre className="p-4 font-mono text-xs text-[#F2EFE8] overflow-x-auto max-h-[360px] whitespace-pre-wrap break-words">
                        {jsonString}
                      </pre>
                    </motion.div>
                  )}
                </div>
              ) : (
                snippets && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      {(['curl', 'js', 'python', 'php'] as const).map((lang) => (
                        <motion.button
                          key={lang}
                          type="button"
                          whileTap={{ scale: 0.93 }}
                          onClick={() => setSnippetLang(lang)}
                          className={`px-3.5 py-1.5 text-xs font-mono font-bold uppercase cursor-pointer ${
                            snippetLang === lang ? 'manga-btn-ink' : 'manga-btn-paper'
                          }`}
                        >
                          {lang}
                        </motion.button>
                      ))}
                    </div>

                    <div className="bg-[#0A0A0A] border-2 border-[#0A0A0A] shadow-[4px_4px_0px_#D61F26]">
                      <div className="px-4 py-2 border-b border-white/20 flex items-center justify-between text-xs font-mono font-bold text-[#FAF8F3]">
                        <span>{snippetLang.toUpperCase()}</span>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.92 }}
                          onClick={() => copyText(snippets[snippetLang], snippetLang)}
                          className="px-2.5 py-1 bg-[#FAF8F3] text-[#0A0A0A] text-[11px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedKey === snippetLang ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedKey === snippetLang ? 'Disalin' : 'Salin Kode'}</span>
                        </motion.button>
                      </div>
                      <pre className="p-4 font-mono text-xs text-[#FAF8F3] overflow-x-auto whitespace-pre-wrap break-all">
                        {snippets[snippetLang]}
                      </pre>
                    </div>
                  </div>
                )
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

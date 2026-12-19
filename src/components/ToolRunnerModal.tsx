import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import QRCode from 'qrcode';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import {
  Bookmark,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import { ASMAUL_HUSNA, INDO_PROVINCES, type ToolDef } from '../data/toolsCatalog';
import {
  analyzeText,
  buildLoremIpsum,
  calculateQiblaBearing,
  computeHashes,
  computeLineDiff,
  convertBase,
  convertCase,
  decodeBase64,
  decodeJwt,
  encodeBase64,
  formatJson,
  generateColorPalette,
  generateFancyFonts,
  generateStrongPassword,
  generateUuidList,
  hexToColorInfo,
} from '../utils/clientTools';

interface ToolRunnerModalProps {
  tool: ToolDef | null;
  apiKey: string;
  authHeader: string;
  isFavorite: boolean;
  onToggleFavorite: (toolId: string) => void;
  onClose: () => void;
  onLogUsage: (entry: {
    toolId: string;
    toolName: string;
    category: string;
    status: 'ok' | 'error';
    latencyMs: number;
  }) => void;
}

type RunnerTab = 'run' | 'snippet';

function safeUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return /^https?:\/\//i.test(value) ? value : null;
}

function buildApiSnippets(tool: ToolDef, params: Record<string, string>, apiKey: string) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://your-app.vercel.app';
  const safeKey = apiKey || 'YOUR_API_KEY';

  if (tool.mode === 'ai') {
    const body = JSON.stringify(
      {
        mode: tool.aiMode,
        prompt: params.prompt || 'Halo GalaxyHub',
        ...(params.language ? { language: params.language } : {}),
        ...(params.tone ? { tone: params.tone } : {}),
      },
      null,
      2
    );
    return {
      curl: `curl -X POST "${origin}/api/ai/run" \\\n  -H "Content-Type: application/json" \\\n  -H "x-api-key: ${safeKey}" \\\n  -d '${body.replace(/'/g, "'\\''")}'`,
      js: `const res = await fetch("${origin}/api/ai/run", {\n  method: "POST",\n  headers: {\n    "Content-Type": "application/json",\n    "x-api-key": "${safeKey}"\n  },\n  body: JSON.stringify(${body})\n});\nconst data = await res.json();\nconsole.log(data.result);`,
      python: `import requests\n\nres = requests.post(\n    "${origin}/api/ai/run",\n    headers={"x-api-key": "${safeKey}"},\n    json=${body.replace(/true/g, 'True').replace(/false/g, 'False')}\n)\nprint(res.json()["result"])`,
      php: `<?php\n$ch = curl_init("${origin}/api/ai/run");\ncurl_setopt_array($ch, [\n  CURLOPT_RETURNTRANSFER => true,\n  CURLOPT_POST => true,\n  CURLOPT_HTTPHEADER => ["Content-Type: application/json", "x-api-key: ${safeKey}"],\n  CURLOPT_POSTFIELDS => '${body.replace(/'/g, "\\'")}'\n]);\n$response = curl_exec($ch);\necho $response;`,
    };
  }

  const qs = new URLSearchParams();
  tool.params.forEach((p) => {
    if (params[p.name]) qs.set(p.name, params[p.name]);
  });
  qs.set('apikey', safeKey);
  const fullUrl = `${origin}${tool.endpoint || `/api/tools/proxy/${tool.proxyKey}`}?${qs.toString()}`;

  return {
    curl: `curl "${fullUrl}"`,
    js: `const res = await fetch("${fullUrl}");\nconst data = await res.json();\nconsole.log(data);`,
    python: `import requests\n\nres = requests.get("${fullUrl}")\nprint(res.json())`,
    php: `<?php\n$response = file_get_contents("${fullUrl}");\necho $response;`,
  };
}

export function ToolRunnerModal({
  tool,
  apiKey,
  authHeader,
  isFavorite,
  onToggleFavorite,
  onClose,
  onLogUsage,
}: ToolRunnerModalProps) {
  const [params, setParams] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<RunnerTab>('run');
  const [snippetLang, setSnippetLang] = useState<'curl' | 'js' | 'python' | 'php'>('curl');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [apiData, setApiData] = useState<any>(null);
  const [rawJsonOpen, setRawJsonOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Client interactive tool states
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [hashes, setHashes] = useState<Record<string, string>>({});
  const [tasbihCount, setTasbihCount] = useState(0);
  const [tasbihTarget, setTasbihTarget] = useState(33);
  const [clockNow, setClockNow] = useState(() => new Date());
  const [base64Mode, setBase64Mode] = useState<'encode' | 'decode'>('encode');
  const [jsonCompact, setJsonCompact] = useState(false);
  const [uuidSeed, setUuidSeed] = useState(0);
  const [pwSeed, setPwSeed] = useState(0);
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
    setLatencyMs(null);
    setRawJsonOpen(false);
    setTasbihCount(0);
    setJsonCompact(false);
    setBase64Mode('encode');
    bodyScrollRef.current?.scrollTo({ top: 0 });
  }, [tool]);

  // Live clock ticking for world-clock tool
  useEffect(() => {
    if (tool?.id !== 'world-clock') return;
    const t = window.setInterval(() => setClockNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, [tool?.id]);

  // Auto-render QR code locally
  useEffect(() => {
    if (tool?.id !== 'qr-generator') return;
    const text = params.text || 'https://t.me/WahyuDevWeb';
    const color = /^#[0-9a-fA-F]{6}$/.test(params.color || '') ? params.color : '#0f172a';
    QRCode.toDataURL(text, {
      width: 360,
      margin: 2,
      color: { dark: color, light: '#f8fafc' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [tool?.id, params.text, params.color]);

  // Auto-compute Web Crypto hashes locally
  useEffect(() => {
    if (tool?.id !== 'hash-generator') return;
    computeHashes(params.input || '')
      .then(setHashes)
      .catch(() => setHashes({}));
  }, [tool?.id, params.input]);

  const copyText = (text: string, id: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(id);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleRunServerTool = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!tool || tool.mode === 'client') return;
    setLoading(true);
    setError('');
    const t0 = performance.now();
    try {
      let resp: Response;
      if (tool.mode === 'ai') {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'X-Requested-With': 'GalaxyHub',
        };
        if (authHeader) headers.Authorization = authHeader;
        resp = await fetch('/api/ai/run', {
          method: 'POST',
          credentials: 'same-origin',
          headers,
          body: JSON.stringify({
            mode: tool.aiMode,
            prompt: params.prompt || '',
            language: params.language,
            tone: params.tone,
          }),
        });
      } else {
        const qs = new URLSearchParams();
        tool.params.forEach((p) => {
          if (params[p.name] !== undefined && params[p.name] !== '') {
            qs.set(p.name, params[p.name]);
          }
        });
        const headers: Record<string, string> = { 'X-Requested-With': 'GalaxyHub' };
        if (authHeader) headers.Authorization = authHeader;
        resp = await fetch(`${tool.endpoint}?${qs.toString()}`, {
          credentials: 'same-origin',
          headers,
        });
      }
      const json = await resp.json();
      const elapsed = Math.round(performance.now() - t0);
      setLatencyMs(json.latencyMs ?? elapsed);
      if (!resp.ok || json.ok === false) {
        setError(json.error || 'Gagal menjalankan tool.');
        onLogUsage({
          toolId: tool.id,
          toolName: tool.name,
          category: tool.category,
          status: 'error',
          latencyMs: elapsed,
        });
        return;
      }
      setApiData(tool.mode === 'ai' ? json : json.data);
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

  // Client computed outputs
  const markdownHtml = useMemo(() => {
    if (tool?.id !== 'markdown-preview') return '';
    const parsed = marked.parse(params.input || '', { async: false }) as string;
    return DOMPurify.sanitize(parsed);
  }, [tool?.id, params.input]);

  const uuidList = useMemo(() => {
    if (tool?.id !== 'uuid-generator') return [];
    void uuidSeed;
    return generateUuidList(Number(params.count) || 5, params.prefix || '');
  }, [tool?.id, params.count, params.prefix, uuidSeed]);

  const passwordResult = useMemo(() => {
    if (tool?.id !== 'password-generator') return null;
    void pwSeed;
    return generateStrongPassword(Number(params.length) || 20);
  }, [tool?.id, params.length, pwSeed]);

  const snippets = useMemo(
    () => (tool && tool.mode !== 'client' ? buildApiSnippets(tool, params, apiKey) : null),
    [tool, params, apiKey]
  );

  // Escape key closes modal
  useEffect(() => {
    if (!tool) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tool, onClose]);

  const renderClientOutput = () => {
    if (!tool) return null;

    switch (tool.id) {
      case 'qr-generator':
        return (
          <div className="flex flex-col items-center gap-4 py-4">
            {qrDataUrl ? (
              <div className="p-4 bg-white rounded-2xl shadow-xl">
                <img src={qrDataUrl} alt="Generated QR Code" className="w-56 h-56 block" />
              </div>
            ) : (
              <div className="w-56 h-56 rounded-2xl bg-slate-900/70 flex items-center justify-center text-xs text-slate-400">
                Masukkan teks untuk membuat QR
              </div>
            )}
            {qrDataUrl && (
              <a
                href={qrDataUrl}
                download={`galaxyhub-qr-${Date.now()}.png`}
                className="neon-cta px-5 py-2.5 rounded-xl text-sm font-semibold text-white inline-flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Unduh QR PNG</span>
              </a>
            )}
          </div>
        );

      case 'dicebear-avatar': {
        const seed = encodeURIComponent(params.seed || 'Wahyu Ramadhan');
        const style = encodeURIComponent(params.style || 'avataaars');
        const svgUrl = `https://api.dicebear.com/9.x/${style}/svg?seed=${seed}`;
        return (
          <div className="flex flex-col items-center gap-4 py-4">
            <div className="w-44 h-44 rounded-3xl overflow-hidden bg-slate-900/80 border border-slate-700/70 flex items-center justify-center p-2">
              <img src={svgUrl} alt="Avatar preview" referrerPolicy="no-referrer" className="w-full h-full object-contain" />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => copyText(svgUrl, 'avatar-url')}
                className="px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-xs font-medium text-slate-100 inline-flex items-center gap-2 cursor-pointer"
              >
                {copiedKey === 'avatar-url' ? <Check className="w-3.5 h-3.5 text-cyan-300" /> : <Copy className="w-3.5 h-3.5" />}
                <span>Salin URL SVG</span>
              </button>
              <a
                href={svgUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="neon-cta px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-2"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Buka Gambar</span>
              </a>
            </div>
          </div>
        );
      }

      case 'color-palette': {
        const palette = generateColorPalette(params.hex || '#22D3EE');
        const cssVars = palette.map((c, i) => `  --galaxy-${i + 1}: ${c};`).join('\n');
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-5 gap-2">
              {palette.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => copyText(c, c)}
                  className="group flex flex-col items-center gap-2 cursor-pointer"
                >
                  <div
                    className="w-full h-24 rounded-xl border border-white/10 transition-transform group-hover:scale-[1.03]"
                    style={{ backgroundColor: c }}
                  />
                  <span className="font-mono text-xs text-slate-300 tabular-nums">
                    {copiedKey === c ? 'Disalin' : c}
                  </span>
                </button>
              ))}
            </div>
            <pre className="p-4 rounded-xl bg-slate-950/80 border border-slate-800/80 font-mono text-xs text-cyan-200 overflow-x-auto">{`:root {\n${cssVars}\n}`}</pre>
          </div>
        );
      }

      case 'gradient-maker': {
        const c1 = params.c1 || '#06B6D4';
        const c2 = params.c2 || '#6366F1';
        const c3 = params.c3 || '#8B5CF6';
        const angle = Math.max(0, Math.min(360, Number(params.angle) || 135));
        const css = `background: linear-gradient(${angle}deg, ${c1} 0%, ${c2} 52%, ${c3} 100%);`;
        return (
          <div className="space-y-4">
            <div
              className="w-full h-44 rounded-2xl border border-white/10"
              style={{ background: `linear-gradient(${angle}deg, ${c1} 0%, ${c2} 52%, ${c3} 100%)` }}
            />
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-950/80 border border-slate-800/80">
              <code className="font-mono text-xs text-cyan-200 break-all">{css}</code>
              <button
                type="button"
                onClick={() => copyText(css, 'grad')}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-white shrink-0 cursor-pointer"
              >
                {copiedKey === 'grad' ? 'Disalin' : 'Salin CSS'}
              </button>
            </div>
          </div>
        );
      }

      case 'username-ideas': {
        const base = (params.seed || 'wahyu').toLowerCase().replace(/[^a-z0-9]/g, '') || 'user';
        const ideas = [
          `${base}.dev`,
          `${base}labs`,
          `hey${base}`,
          `${base}_studio`,
          `not${base}`,
          `${base}.web`,
          `its${base}id`,
          `${base}space`,
          `${base}craft`,
          `real${base}`,
        ];
        return (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {ideas.map((idea) => (
              <button
                key={idea}
                type="button"
                onClick={() => copyText(idea, idea)}
                className="px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80 hover:border-cyan-400/40 text-left font-mono text-xs text-slate-200 flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="truncate">{idea}</span>
                {copiedKey === idea ? <Check className="w-3.5 h-3.5 text-cyan-300 shrink-0" /> : <Copy className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
              </button>
            ))}
          </div>
        );
      }

      case 'asmaul-husna': {
        const q = (params.filter || '').trim().toLowerCase();
        const filtered = ASMAUL_HUSNA.filter(
          (item) =>
            !q ||
            item.latin.toLowerCase().includes(q) ||
            item.arti.toLowerCase().includes(q) ||
            String(item.no) === q
        );
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
            {filtered.map((item) => (
              <div key={item.no} className="p-3.5 rounded-xl bg-slate-950/65 border border-slate-800/80 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-slate-500 tabular-nums">{item.no}. {item.latin}</div>
                  <div className="text-sm text-slate-200 truncate">{item.arti}</div>
                </div>
                <div className="text-xl font-semibold text-cyan-200 shrink-0" dir="rtl">{item.arab}</div>
              </div>
            ))}
          </div>
        );
      }

      case 'tasbih-digital':
        return (
          <div className="flex flex-col items-center gap-6 py-6">
            <div className="flex items-center gap-2">
              {[33, 99, 1000].map((target) => (
                <button
                  key={target}
                  type="button"
                  onClick={() => setTasbihTarget(target)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    tasbihTarget === target
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                      : 'bg-slate-900/60 text-slate-400 border border-slate-800'
                  }`}
                >
                  Target {target === 1000 ? 'Bebas' : target}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setTasbihCount((c) => (tasbihTarget < 1000 && c >= tasbihTarget ? 1 : c + 1));
                if (navigator.vibrate) navigator.vibrate(15);
              }}
              className="w-44 h-44 rounded-full neon-cta flex flex-col items-center justify-center cursor-pointer select-none"
            >
              <span className="font-mono text-5xl font-bold text-white tabular-nums">{tasbihCount}</span>
              <span className="text-xs text-cyan-100/80 mt-1">
                {tasbihTarget < 1000 ? `/ ${tasbihTarget}` : 'Ketuk dzikir'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTasbihCount(0)}
              className="px-4 py-2 rounded-xl bg-slate-900/80 border border-slate-700/80 text-xs text-slate-300 inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Hitungan</span>
            </button>
          </div>
        );

      case 'zakat-calc': {
        const wealth = Number(params.wealth) || 0;
        const goldPrice = Number(params.goldPrice) || 1500000;
        const nishab = 85 * goldPrice;
        const wajib = wealth >= nishab;
        const zakat = wajib ? wealth * 0.025 : 0;
        const fmt = (n: number) => `Rp ${Math.round(n).toLocaleString('id-ID')}`;
        return (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/80">
              <div className="text-xs text-slate-400">Nishab (85 gr Emas)</div>
              <div className="font-mono text-base font-semibold text-white mt-1 tabular-nums">{fmt(nishab)}</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/80">
              <div className="text-xs text-slate-400">Status Wajib Zakat</div>
              <div className={`text-base font-semibold mt-1 ${wajib ? 'text-cyan-300' : 'text-slate-300'}`}>
                {wajib ? 'Wajib Zakat' : 'Belum Nishab'}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-slate-950/70 border border-cyan-500/30">
              <div className="text-xs text-slate-400">Zakat 2,5%</div>
              <div className="font-mono text-base font-semibold text-cyan-200 mt-1 tabular-nums">{fmt(zakat)}</div>
            </div>
          </div>
        );
      }

      case 'qibla-calc': {
        const lat = Number(params.lat) || -6.2088;
        const lon = Number(params.lon) || 106.8456;
        const deg = calculateQiblaBearing(lat, lon);
        return (
          <div className="flex flex-col sm:flex-row items-center gap-6 p-5 rounded-2xl bg-slate-950/70 border border-slate-800/80">
            <div className="relative w-36 h-36 rounded-full border border-cyan-400/30 bg-slate-900/70 flex items-center justify-center shrink-0">
              <span className="absolute top-2 text-[11px] font-mono text-slate-400">U</span>
              <span className="absolute right-2.5 text-[11px] font-mono text-slate-400">T</span>
              <span className="absolute bottom-2 text-[11px] font-mono text-slate-400">S</span>
              <span className="absolute left-2.5 text-[11px] font-mono text-slate-400">B</span>
              <div
                className="w-1 h-16 rounded-full bg-gradient-to-t from-violet-500/40 to-cyan-300 origin-bottom -translate-y-8"
                style={{ transform: `rotate(${deg}deg)` }}
              />
            </div>
            <div className="space-y-1 text-center sm:text-left">
              <div className="text-xs text-slate-400">Sudut Arah Kiblat dari Utara</div>
              <div className="font-mono text-4xl font-bold text-cyan-200 tabular-nums">{deg.toFixed(1)}°</div>
              <p className="text-xs text-slate-400">
                Koordinat {lat.toFixed(4)}, {lon.toFixed(4)} menuju Ka’bah (21.4225°, 39.8262°).
              </p>
            </div>
          </div>
        );
      }

      case 'indo-provinces': {
        const q = (params.filter || '').trim().toLowerCase();
        const rows = INDO_PROVINCES.filter(
          (p) => !q || p.province.toLowerCase().includes(q) || p.capital.toLowerCase().includes(q)
        );
        return (
          <div className="max-h-[360px] overflow-y-auto rounded-xl border border-slate-800/80">
            <table className="w-full text-sm">
              <thead className="bg-slate-900/90 sticky top-0 text-xs text-slate-400">
                <tr>
                  <th className="py-2.5 px-3 text-left font-medium">Provinsi</th>
                  <th className="py-2.5 px-3 text-left font-medium">Ibu Kota</th>
                  <th className="py-2.5 px-3 text-right font-medium">Zona</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {rows.map((r) => (
                  <tr key={r.province} className="hover:bg-slate-800/30">
                    <td className="py-2 px-3 text-slate-200">{r.province}</td>
                    <td className="py-2 px-3 text-slate-400">{r.capital}</td>
                    <td className="py-2 px-3 text-right font-mono text-xs text-cyan-300">{r.tz}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }

      case 'world-clock': {
        const zones = [
          { label: 'WIB · Jakarta', tz: 'Asia/Jakarta' },
          { label: 'WITA · Makassar', tz: 'Asia/Makassar' },
          { label: 'WIT · Jayapura', tz: 'Asia/Jayapura' },
          { label: 'UTC · Global', tz: 'UTC' },
          { label: 'Tokyo', tz: 'Asia/Tokyo' },
          { label: 'London', tz: 'Europe/London' },
          { label: 'New York', tz: 'America/New_York' },
          { label: 'Makkah', tz: 'Asia/Riyadh' },
        ];
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {zones.map((z) => {
              const timeStr = new Intl.DateTimeFormat('id-ID', {
                timeZone: z.tz,
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: false,
              }).format(clockNow);
              const dateStr = new Intl.DateTimeFormat('id-ID', {
                timeZone: z.tz,
                weekday: 'short',
                day: 'numeric',
                month: 'short',
              }).format(clockNow);
              return (
                <div key={z.tz} className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/80 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-white">{z.label}</div>
                    <div className="text-xs text-slate-400">{dateStr}</div>
                  </div>
                  <div className="font-mono text-2xl font-semibold text-cyan-200 tabular-nums">{timeStr}</div>
                </div>
              );
            })}
          </div>
        );
      }

      case 'json-formatter': {
        const res = formatJson(params.input || '{}', jsonCompact ? 0 : 2);
        return (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setJsonCompact(false)}
                className={`px-3 py-1.5 rounded-lg text-xs cursor-pointer ${!jsonCompact ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35' : 'bg-slate-900 text-slate-400'}`}
              >
                Rapikan (Beautify)
              </button>
              <button
                type="button"
                onClick={() => setJsonCompact(true)}
                className={`px-3 py-1.5 rounded-lg text-xs cursor-pointer ${jsonCompact ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35' : 'bg-slate-900 text-slate-400'}`}
              >
                Minify
              </button>
              {res.ok && (
                <button
                  type="button"
                  onClick={() => copyText(res.output, 'json-out')}
                  className="ml-auto px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-white cursor-pointer"
                >
                  {copiedKey === 'json-out' ? 'Disalin' : 'Salin JSON'}
                </button>
              )}
            </div>
            {res.ok ? (
              <pre className="p-4 rounded-xl bg-slate-950/85 border border-slate-800/80 font-mono text-xs text-cyan-100 overflow-x-auto max-h-72">{res.output}</pre>
            ) : (
              <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-400/30 text-xs text-rose-200">{res.error}</div>
            )}
          </div>
        );
      }

      case 'base64-tool': {
        const result = base64Mode === 'encode'
          ? { ok: true, output: encodeBase64(params.input || ''), error: undefined }
          : decodeBase64(params.input || '');
        return (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setBase64Mode('encode')}
                className={`px-3 py-1.5 rounded-lg text-xs cursor-pointer ${base64Mode === 'encode' ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35' : 'bg-slate-900 text-slate-400'}`}
              >
                Encode
              </button>
              <button
                type="button"
                onClick={() => setBase64Mode('decode')}
                className={`px-3 py-1.5 rounded-lg text-xs cursor-pointer ${base64Mode === 'decode' ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35' : 'bg-slate-900 text-slate-400'}`}
              >
                Decode
              </button>
              {result.ok && (
                <button type="button" onClick={() => copyText(result.output, 'b64')} className="ml-auto px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-white cursor-pointer">
                  {copiedKey === 'b64' ? 'Disalin' : 'Salin'}
                </button>
              )}
            </div>
            <pre className="p-4 rounded-xl bg-slate-950/85 border border-slate-800/80 font-mono text-xs text-slate-100 break-all whitespace-pre-wrap">
              {result.ok ? result.output : result.error}
            </pre>
          </div>
        );
      }

      case 'url-encoder': {
        const raw = params.input || '';
        const encoded = encodeURIComponent(raw);
        let decoded = raw;
        try { decoded = decodeURIComponent(raw); } catch { /* ignore */ }
        let queryPairs: Array<[string, string]> = [];
        try {
          const parsed = new URL(raw);
          queryPairs = Array.from(parsed.searchParams.entries());
        } catch { /* ignore */ }
        return (
          <div className="space-y-3">
            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800/80">
              <div className="flex justify-between text-xs text-slate-400 mb-1">
                <span>Encoded URL</span>
                <button type="button" onClick={() => copyText(encoded, 'url-enc')} className="text-cyan-300 cursor-pointer">
                  {copiedKey === 'url-enc' ? 'Disalin' : 'Salin'}
                </button>
              </div>
              <code className="font-mono text-xs text-cyan-200 break-all">{encoded}</code>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800/80">
              <div className="text-xs text-slate-400 mb-1">Decoded URL</div>
              <code className="font-mono text-xs text-slate-200 break-all">{decoded}</code>
            </div>
            {queryPairs.length > 0 && (
              <div className="rounded-xl border border-slate-800/80 divide-y divide-slate-800/60 overflow-hidden">
                {queryPairs.map(([k, v], i) => (
                  <div key={`${k}-${i}`} className="px-3.5 py-2 bg-slate-950/60 flex justify-between gap-4 font-mono text-xs">
                    <span className="text-violet-300">{k}</span>
                    <span className="text-slate-200 truncate">{v}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'jwt-decoder': {
        const res = decodeJwt(params.token || '');
        if (!res.ok) {
          return <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-400/30 text-xs text-rose-200">{res.error}</div>;
        }
        return (
          <div className="space-y-3">
            <div>
              <div className="text-xs text-slate-400 mb-1">Header</div>
              <pre className="p-3.5 rounded-xl bg-slate-950/85 border border-slate-800/80 font-mono text-xs text-violet-200 overflow-x-auto">{JSON.stringify(res.header, null, 2)}</pre>
            </div>
            <div>
              <div className="text-xs text-slate-400 mb-1">Payload</div>
              <pre className="p-3.5 rounded-xl bg-slate-950/85 border border-slate-800/80 font-mono text-xs text-cyan-200 overflow-x-auto">{JSON.stringify(res.payload, null, 2)}</pre>
            </div>
          </div>
        );
      }

      case 'hash-generator':
        return (
          <div className="space-y-2.5">
            {Object.entries(hashes).map(([algo, val]) => (
              <div key={algo} className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800/80">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-violet-300">{algo}</span>
                  <button type="button" onClick={() => copyText(val, algo)} className="text-cyan-300 cursor-pointer">
                    {copiedKey === algo ? 'Disalin' : 'Salin'}
                  </button>
                </div>
                <code className="font-mono text-xs text-slate-200 break-all">{val}</code>
              </div>
            ))}
          </div>
        );

      case 'uuid-generator':
        return (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setUuidSeed((s) => s + 1)} className="neon-cta px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer">
                Acak Ulang
              </button>
              <button type="button" onClick={() => copyText(uuidList.join('\n'), 'uuids')} className="px-4 py-2 rounded-xl bg-slate-800 text-xs text-white cursor-pointer">
                {copiedKey === 'uuids' ? 'Semua Disalin' : 'Salin Semua'}
              </button>
            </div>
            <div className="max-h-64 overflow-y-auto space-y-1.5">
              {uuidList.map((id) => (
                <div key={id} className="px-3.5 py-2 rounded-lg bg-slate-950/75 border border-slate-800/80 font-mono text-xs text-cyan-200 flex items-center justify-between gap-2">
                  <span className="truncate">{id}</span>
                  <button type="button" onClick={() => copyText(id, id)} className="text-slate-400 hover:text-white cursor-pointer shrink-0">
                    {copiedKey === id ? <Check className="w-3.5 h-3.5 text-cyan-300" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              ))}
            </div>
          </div>
        );

      case 'password-generator':
        return passwordResult ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-950/85 border border-cyan-500/30 flex items-center justify-between gap-3">
              <code className="font-mono text-base sm:text-lg text-cyan-200 break-all">{passwordResult.password}</code>
              <button type="button" onClick={() => copyText(passwordResult.password, 'pw')} className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-white shrink-0 cursor-pointer">
                {copiedKey === 'pw' ? 'Disalin' : 'Salin'}
              </button>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Kekuatan: <strong className="text-cyan-300">{passwordResult.strength}</strong> · Entropi {passwordResult.entropyBits} bit</span>
              <button type="button" onClick={() => setPwSeed((s) => s + 1)} className="neon-cta px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer">
                Buat Baru
              </button>
            </div>
          </div>
        ) : null;

      case 'regex-tester': {
        let matches: string[] = [];
        let rxError = '';
        try {
          const rx = new RegExp(params.pattern || '', params.flags || 'g');
          const found = (params.text || '').match(rx);
          matches = found ? Array.from(found) : [];
        } catch (err) {
          rxError = err instanceof Error ? err.message : 'Regex tidak valid.';
        }
        return rxError ? (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-400/30 text-xs text-rose-200">{rxError}</div>
        ) : (
          <div className="space-y-3">
            <div className="text-xs text-slate-300 tabular-nums">Ditemukan <strong className="text-cyan-300">{matches.length}</strong> kecocokan.</div>
            <div className="flex flex-wrap gap-2">
              {matches.length === 0 ? (
                <span className="text-xs text-slate-500">Tidak ada teks yang cocok.</span>
              ) : (
                matches.map((m, i) => (
                  <code key={`${m}-${i}`} className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-400/30 font-mono text-xs text-cyan-200">{m}</code>
                ))
              )}
            </div>
          </div>
        );
      }

      case 'markdown-preview':
        return (
          <div
            className="markdown-prose p-5 rounded-xl bg-slate-950/75 border border-slate-800/80 max-h-80 overflow-y-auto text-sm"
            dangerouslySetInnerHTML={{ __html: markdownHtml }}
          />
        );

      case 'timestamp-converter': {
        const raw = (params.ts || '').trim();
        let date: Date;
        if (!raw) {
          date = new Date();
        } else {
          const num = Number(raw);
          date = Number.isFinite(num) ? new Date(raw.length <= 10 ? num * 1000 : num) : new Date(raw);
        }
        const valid = !Number.isNaN(date.getTime());
        return valid ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {[
              ['Unix (Detik)', String(Math.floor(date.getTime() / 1000))],
              ['Unix (Milidetik)', String(date.getTime())],
              ['ISO 8601 (UTC)', date.toISOString()],
              ['Waktu Lokal', date.toLocaleString('id-ID')],
            ].map(([lbl, val]) => (
              <div key={lbl} className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800/80">
                <div className="text-slate-400 mb-1">{lbl}</div>
                <div className="font-mono text-sm text-cyan-200 break-all tabular-nums">{val}</div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-400/30 text-xs text-rose-200">Format timestamp tidak valid.</div>
        );
      }

      case 'text-diff': {
        const rows = computeLineDiff(params.left || '', params.right || '');
        return (
          <div className="rounded-xl border border-slate-800/80 overflow-hidden font-mono text-xs max-h-72 overflow-y-auto">
            {rows.map((r, i) => (
              <div
                key={i}
                className={`px-3.5 py-1.5 flex gap-3 ${
                  r.type === 'add'
                    ? 'bg-emerald-500/12 text-emerald-200'
                    : r.type === 'remove'
                    ? 'bg-rose-500/12 text-rose-200'
                    : 'bg-slate-950/60 text-slate-400'
                }`}
              >
                <span className="w-6 text-slate-500 tabular-nums shrink-0">{r.lineNo}</span>
                <span className="w-4 shrink-0">{r.type === 'add' ? '+' : r.type === 'remove' ? '-' : ' '}</span>
                <span className="break-all">{r.text}</span>
              </div>
            ))}
          </div>
        );
      }

      case 'css-glass': {
        const blur = Math.max(0, Math.min(48, Number(params.blur) || 20));
        const op = Math.max(5, Math.min(95, Number(params.opacity) || 55)) / 100;
        const css = `background: rgba(12, 18, 42, ${op.toFixed(2)});\nbackdrop-filter: blur(${blur}px) saturate(145%);\n-webkit-backdrop-filter: blur(${blur}px) saturate(145%);\nborder: 1px solid rgba(165, 180, 252, 0.18);\nborder-radius: 16px;`;
        return (
          <div className="space-y-4">
            <div className="p-8 rounded-2xl bg-gradient-to-br from-cyan-500/35 via-indigo-600/35 to-violet-600/35 flex items-center justify-center">
              <div
                className="w-full max-w-xs p-5 text-center text-white text-sm font-medium"
                style={{
                  background: `rgba(12, 18, 42, ${op.toFixed(2)})`,
                  backdropFilter: `blur(${blur}px) saturate(145%)`,
                  border: '1px solid rgba(165, 180, 252, 0.18)',
                  borderRadius: '16px',
                }}
              >
                Pratinjau Efek Kaca
              </div>
            </div>
            <div className="relative">
              <pre className="p-4 rounded-xl bg-slate-950/85 border border-slate-800/80 font-mono text-xs text-cyan-200 overflow-x-auto">{css}</pre>
              <button type="button" onClick={() => copyText(css, 'glass-css')} className="absolute top-3 right-3 px-3 py-1 rounded-lg bg-slate-800 text-xs text-white cursor-pointer">
                {copiedKey === 'glass-css' ? 'Disalin' : 'Salin'}
              </button>
            </div>
          </div>
        );
      }

      case 'wa-link': {
        const cleanPhone = (params.phone || '').replace(/\D/g, '');
        const waUrl = `https://wa.me/${cleanPhone}${params.message ? `?text=${encodeURIComponent(params.message)}` : ''}`;
        return (
          <div className="space-y-3 p-4 rounded-xl bg-slate-950/75 border border-slate-800/80">
            <div className="text-xs text-slate-400">Link WhatsApp Siap Pakai</div>
            <code className="block font-mono text-xs text-cyan-200 break-all">{waUrl}</code>
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" onClick={() => copyText(waUrl, 'wa')} className="px-4 py-2 rounded-xl bg-slate-800 text-xs text-white cursor-pointer">
                {copiedKey === 'wa' ? 'Disalin' : 'Salin Link'}
              </button>
              {cleanPhone && (
                <a href={waUrl} target="_blank" rel="noopener noreferrer" className="neon-cta px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5">
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Buka WhatsApp</span>
                </a>
              )}
            </div>
          </div>
        );
      }

      case 'fancy-fonts': {
        const styles = generateFancyFonts(params.text || 'Wahyu Ramadhan');
        return (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {styles.map((s) => (
              <div key={s.style} className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] text-slate-500">{s.style}</div>
                  <div className="text-base text-white truncate">{s.value}</div>
                </div>
                <button type="button" onClick={() => copyText(s.value, s.style)} className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200 shrink-0 cursor-pointer">
                  {copiedKey === s.style ? 'Disalin' : 'Salin'}
                </button>
              </div>
            ))}
          </div>
        );
      }

      case 'case-converter': {
        const out = convertCase(params.text || 'GalaxyHub Tools');
        return (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {Object.entries(out).map(([lbl, val]) => (
              <div key={lbl} className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] text-slate-500">{lbl}</div>
                  <code className="font-mono text-xs text-cyan-200 break-all">{val}</code>
                </div>
                <button type="button" onClick={() => copyText(val, lbl)} className="px-2.5 py-1 rounded-lg bg-slate-800 text-xs text-slate-200 shrink-0 cursor-pointer">
                  {copiedKey === lbl ? 'Disalin' : 'Salin'}
                </button>
              </div>
            ))}
          </div>
        );
      }

      case 'word-counter': {
        const s = analyzeText(params.text || '');
        return (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ['Kata', s.words],
              ['Karakter', s.chars],
              ['Tanpa Spasi', s.charsNoSpace],
              ['Kalimat', s.sentences],
              ['Paragraf', s.paragraphs],
              ['Baris', s.lines],
              ['Waktu Baca', `${s.readMinutes} mnt`],
            ].map(([lbl, val]) => (
              <div key={String(lbl)} className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800/80">
                <div className="text-xs text-slate-400">{lbl}</div>
                <div className="font-mono text-xl font-semibold text-white mt-1 tabular-nums">{val}</div>
              </div>
            ))}
          </div>
        );
      }

      case 'lorem-ipsum': {
        const text = buildLoremIpsum(Number(params.paragraphs) || 3);
        return (
          <div className="space-y-3">
            <div className="flex justify-end">
              <button type="button" onClick={() => copyText(text, 'lorem')} className="px-3.5 py-1.5 rounded-lg bg-slate-800 text-xs text-white cursor-pointer">
                {copiedKey === 'lorem' ? 'Disalin' : 'Salin Teks'}
              </button>
            </div>
            <div className="p-4 rounded-xl bg-slate-950/75 border border-slate-800/80 text-sm text-slate-300 whitespace-pre-line leading-relaxed max-h-64 overflow-y-auto">
              {text}
            </div>
          </div>
        );
      }

      case 'color-converter': {
        const info = hexToColorInfo(params.hex || '#8B5CF6');
        if (!info) return <div className="text-xs text-rose-300">Kode warna HEX tidak valid.</div>;
        return (
          <div className="space-y-3">
            <div className="h-20 rounded-xl border border-white/10" style={{ backgroundColor: info.hex }} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                ['HEX', info.hex],
                ['RGB', info.rgb],
                ['HSL', info.hsl],
                ['CMYK', info.cmyk],
              ].map(([lbl, val]) => (
                <button key={lbl} type="button" onClick={() => copyText(val, lbl)} className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 text-left flex items-center justify-between cursor-pointer">
                  <div>
                    <div className="text-[11px] text-slate-400">{lbl}</div>
                    <div className="font-mono text-xs text-cyan-200">{val}</div>
                  </div>
                  {copiedKey === lbl ? <Check className="w-3.5 h-3.5 text-cyan-300" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
                </button>
              ))}
            </div>
          </div>
        );
      }

      case 'base-converter': {
        const res = convertBase(params.value || '2026', Number(params.base) || 10);
        if (!res) return <div className="text-xs text-rose-300">Nilai tidak sesuai dengan basis asal.</div>;
        return (
          <div className="grid grid-cols-2 gap-2.5">
            {Object.entries(res).map(([lbl, val]) => (
              <div key={lbl} className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800/80">
                <div className="text-xs text-slate-400">{lbl}</div>
                <div className="font-mono text-sm text-cyan-200 break-all mt-1 tabular-nums">{val}</div>
              </div>
            ))}
          </div>
        );
      }

      case 'unit-converter': {
        const mult: Record<string, number> = {
          B: 1,
          KB: 1024,
          MB: 1024 ** 2,
          GB: 1024 ** 3,
          TB: 1024 ** 4,
        };
        const bytes = (Number(params.amount) || 0) * (mult[params.unit || 'MB'] || 1);
        return (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {Object.entries(mult).map(([unit, div]) => (
              <div key={unit} className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800/80">
                <div className="text-xs text-slate-400">{unit}</div>
                <div className="font-mono text-sm text-cyan-200 mt-1 tabular-nums">
                  {(bytes / div).toLocaleString('id-ID', { maximumFractionDigits: 4 })}
                </div>
              </div>
            ))}
          </div>
        );
      }

      default:
        return null;
    }
  };

  const renderServerOutput = () => {
    if (!tool || !apiData) return null;

    if (tool.mode === 'ai') {
      const rendered = DOMPurify.sanitize(marked.parse(String(apiData.result || ''), { async: false }) as string);
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Respons AI {latencyMs !== null ? `· ${latencyMs} ms` : ''}</span>
            <button
              type="button"
              onClick={() => copyText(String(apiData.result || ''), 'ai-out')}
              className="text-cyan-300 hover:text-cyan-200 cursor-pointer"
            >
              {copiedKey === 'ai-out' ? 'Disalin' : 'Salin Jawaban'}
            </button>
          </div>
          <div
            className="markdown-prose p-5 rounded-xl bg-slate-950/80 border border-slate-800/80 text-sm max-h-96 overflow-y-auto"
            dangerouslySetInnerHTML={{ __html: rendered }}
          />
        </div>
      );
    }

    // Tailored rich views for popular endpoints
    let visualCard: React.ReactNode = null;

    if ((tool.id === 'tiktok-downloader' || tool.id === 'tiktok-audio') && apiData?.data) {
      const info = apiData.data;
      const playUrl = safeUrl(info.hdplay) || safeUrl(info.play);
      const musicUrl = safeUrl(info.music);
      const coverUrl = safeUrl(info.cover);
      visualCard = (
        <div className="p-4 rounded-xl bg-slate-950/75 border border-slate-800/80 space-y-4">
          <div className="flex flex-col sm:flex-row gap-4">
            {coverUrl && (
              <img src={coverUrl} alt="TikTok cover" referrerPolicy="no-referrer" className="w-28 h-36 rounded-xl object-cover shrink-0" />
            )}
            <div className="space-y-2 min-w-0">
              <div className="text-sm font-semibold text-white">{info.title || 'Video TikTok'}</div>
              <div className="text-xs text-slate-400">
                @{info.author?.unique_id || 'unknown'} · {Number(info.play_count || 0).toLocaleString('id-ID')} tayangan
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                {playUrl && (
                  <a href={playUrl} target="_blank" rel="noopener noreferrer" className="neon-cta px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5">
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh Video No-WM</span>
                  </a>
                )}
                {musicUrl && (
                  <a href={musicUrl} target="_blank" rel="noopener noreferrer" className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-medium text-white inline-flex items-center gap-1.5">
                    <Download className="w-3.5 h-3.5" />
                    <span>Audio MP3</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      );
    } else if (tool.id === 'youtube-info' && apiData?.thumbnails) {
      visualCard = (
        <div className="space-y-3 p-4 rounded-xl bg-slate-950/75 border border-slate-800/80">
          <div className="text-sm font-semibold text-white">{apiData.title}</div>
          <div className="text-xs text-slate-400">{apiData.author_name}</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {Object.entries(apiData.thumbnails).map(([size, url]) => (
              <a
                key={size}
                href={String(url)}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-xl overflow-hidden border border-slate-800 hover:border-cyan-400/40 block"
              >
                <img src={String(url)} alt={`Thumbnail ${size}`} referrerPolicy="no-referrer" className="w-full aspect-video object-cover" />
                <div className="px-3 py-1.5 bg-slate-900/90 text-xs text-slate-300 flex justify-between">
                  <span className="uppercase">{size}</span>
                  <span className="text-cyan-300">Buka</span>
                </div>
              </a>
            ))}
          </div>
        </div>
      );
    } else if (tool.id === 'github-user' && apiData?.profile) {
      const p = apiData.profile;
      const repos = Array.isArray(apiData.repos) ? apiData.repos : [];
      visualCard = (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-950/75 border border-slate-800/80 flex items-center gap-4">
            {safeUrl(p.avatar_url) && (
              <img src={p.avatar_url} alt={p.login} referrerPolicy="no-referrer" className="w-16 h-16 rounded-2xl object-cover shrink-0" />
            )}
            <div className="min-w-0">
              <div className="text-base font-semibold text-white">{p.name || p.login}</div>
              <div className="text-xs text-cyan-300">@{p.login}</div>
              {p.bio && <p className="text-xs text-slate-400 mt-1 line-clamp-2">{p.bio}</p>}
              <div className="text-xs text-slate-400 mt-1.5 tabular-nums">
                {p.public_repos} repo · {p.followers} followers · {p.following} following
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {repos.slice(0, 6).map((r: any) => (
              <a
                key={r.id}
                href={safeUrl(r.html_url) || '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="p-3 rounded-xl bg-slate-950/65 border border-slate-800/80 hover:border-cyan-400/40 block"
              >
                <div className="text-sm font-medium text-white truncate">{r.name}</div>
                <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
                  {r.language || 'Code'} · {r.stargazers_count} stars
                </div>
              </a>
            ))}
          </div>
        </div>
      );
    } else if (tool.id === 'jadwal-sholat' && apiData?.data?.timings) {
      const timings = apiData.data.timings;
      const items = [
        ['Imsak', timings.Imsak],
        ['Subuh', timings.Fajr],
        ['Terbit', timings.Sunrise],
        ['Dzuhur', timings.Dhuhr],
        ['Ashar', timings.Asr],
        ['Maghrib', timings.Maghrib],
        ['Isya', timings.Isha],
      ];
      visualCard = (
        <div className="space-y-3">
          <div className="text-xs text-slate-300">
            {apiData.data.date?.readable} · {apiData.data.date?.hijri?.day} {apiData.data.date?.hijri?.month?.en} {apiData.data.date?.hijri?.year} H
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {items.map(([lbl, val]) => (
              <div key={lbl} className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800/80">
                <div className="text-xs text-slate-400">{lbl}</div>
                <div className="font-mono text-lg font-semibold text-cyan-200 mt-1 tabular-nums">{val}</div>
              </div>
            ))}
          </div>
        </div>
      );
    } else if (tool.id === 'quran-surah' && Array.isArray(apiData?.data) && apiData.data.length >= 2) {
      const arab = apiData.data[0];
      const indo = apiData.data[1];
      visualCard = (
        <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
          <div className="text-sm font-semibold text-white">
            {arab.englishName} · {arab.name} ({arab.numberOfAyahs} ayat)
          </div>
          {arab.ayahs?.slice(0, 30).map((a: any, i: number) => (
            <div key={a.number} className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-2">
              <div className="text-xl leading-loose text-right text-cyan-100" dir="rtl">{a.text}</div>
              <div className="text-xs text-slate-300 leading-relaxed">
                <span className="font-mono text-cyan-300 mr-2">{a.numberInSurah}.</span>
                {indo.ayahs?.[i]?.text}
              </div>
            </div>
          ))}
        </div>
      );
    } else if (tool.id === 'quran-random' && Array.isArray(apiData?.data) && apiData.data.length >= 2) {
      const arab = apiData.data[0];
      const indo = apiData.data[1];
      visualCard = (
        <div className="p-5 rounded-xl bg-slate-950/75 border border-slate-800/80 space-y-3">
          <div className="text-xs text-cyan-300">
            QS. {arab.surah?.englishName} : {arab.numberInSurah}
          </div>
          <div className="text-2xl leading-loose text-right text-white" dir="rtl">{arab.text}</div>
          <p className="text-sm text-slate-300 leading-relaxed">{indo.text}</p>
        </div>
      );
    } else if ((tool.id === 'anime-search' || tool.id === 'anime-top' || tool.id === 'manga-search') && Array.isArray(apiData?.data)) {
      visualCard = (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-96 overflow-y-auto pr-1">
          {apiData.data.slice(0, 10).map((item: any) => (
            <a
              key={item.mal_id}
              href={safeUrl(item.url) || '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 hover:border-cyan-400/40 flex gap-3"
            >
              {safeUrl(item.images?.jpg?.image_url) && (
                <img src={item.images.jpg.image_url} alt={item.title} referrerPolicy="no-referrer" className="w-16 h-24 rounded-lg object-cover shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-sm font-medium text-white line-clamp-2">{item.title}</div>
                <div className="text-xs text-cyan-300 mt-1 tabular-nums">
                  {item.score ? `Skor ${item.score}` : item.type || 'Info'}
                </div>
                <div className="text-xs text-slate-400 mt-1 line-clamp-2">{item.synopsis || ''}</div>
              </div>
            </a>
          ))}
        </div>
      );
    } else if (tool.id === 'waifu-random' && safeUrl(apiData?.url)) {
      visualCard = (
        <div className="flex flex-col items-center gap-3">
          <img src={apiData.url} alt="Anime art" referrerPolicy="no-referrer" className="max-h-80 rounded-2xl border border-slate-800/80 object-contain" />
        </div>
      );
    } else if (tool.id === 'random-pets' && Array.isArray(apiData) && safeUrl(apiData[0]?.url)) {
      visualCard = (
        <div className="flex justify-center">
          <img src={apiData[0].url} alt="Random cat" referrerPolicy="no-referrer" className="max-h-80 rounded-2xl border border-slate-800/80 object-contain" />
        </div>
      );
    } else if (tool.id === 'random-advice' && apiData?.slip?.advice) {
      visualCard = (
        <div className="p-6 rounded-2xl bg-slate-950/75 border border-cyan-500/25 text-center">
          <p className="text-lg font-medium text-white leading-relaxed">“{apiData.slip.advice}”</p>
        </div>
      );
    } else if (tool.id === 'weather-forecast' && apiData?.forecast?.current) {
      const cur = apiData.forecast.current;
      const loc = apiData.location;
      visualCard = (
        <div className="p-5 rounded-xl bg-slate-950/75 border border-slate-800/80 space-y-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-white">{loc?.name}, {loc?.country}</div>
              <div className="text-xs text-slate-400">Terasa seperti {cur.apparent_temperature}°C</div>
            </div>
            <div className="font-mono text-4xl font-bold text-cyan-200 tabular-nums">{cur.temperature_2m}°C</div>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-900/70">Kelembapan <span className="font-mono text-white float-right tabular-nums">{cur.relative_humidity_2m}%</span></div>
            <div className="p-3 rounded-lg bg-slate-900/70">Angin <span className="font-mono text-white float-right tabular-nums">{cur.wind_speed_10m} km/j</span></div>
          </div>
        </div>
      );
    } else if (tool.id === 'currency-converter' && apiData?.rates) {
      const popular = ['IDR', 'USD', 'EUR', 'SGD', 'MYR', 'JPY', 'GBP', 'SAR'];
      visualCard = (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {popular.filter((c) => apiData.rates[c]).map((code) => (
            <div key={code} className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800/80">
              <div className="text-xs text-slate-400">{code}</div>
              <div className="font-mono text-sm font-semibold text-cyan-200 mt-1 tabular-nums">
                {Number(apiData.rates[code]).toLocaleString('id-ID', { maximumFractionDigits: 4 })}
              </div>
            </div>
          ))}
        </div>
      );
    } else if (tool.id === 'itunes-music' && Array.isArray(apiData?.results)) {
      visualCard = (
        <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
          {apiData.results.slice(0, 6).map((t: any) => (
            <div key={t.trackId} className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 flex items-center gap-3">
              {safeUrl(t.artworkUrl100) && (
                <img src={t.artworkUrl100} alt={t.trackName} referrerPolicy="no-referrer" className="w-12 h-12 rounded-lg object-cover shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-white truncate">{t.trackName}</div>
                <div className="text-xs text-slate-400 truncate">{t.artistName}</div>
                {safeUrl(t.previewUrl) && (
                  <audio controls src={t.previewUrl} className="w-full h-8 mt-2" />
                )}
              </div>
            </div>
          ))}
        </div>
      );
    } else if (tool.id === 'wikipedia' && apiData?.extract) {
      visualCard = (
        <div className="p-4 rounded-xl bg-slate-950/75 border border-slate-800/80 flex flex-col sm:flex-row gap-4">
          {safeUrl(apiData.thumbnail?.source) && (
            <img src={apiData.thumbnail.source} alt={apiData.title} referrerPolicy="no-referrer" className="w-28 h-28 rounded-xl object-cover shrink-0" />
          )}
          <div className="space-y-2">
            <div className="text-base font-semibold text-white">{apiData.title}</div>
            <p className="text-xs text-slate-300 leading-relaxed">{apiData.extract}</p>
          </div>
        </div>
      );
    } else if (tool.id === 'iss-tracker' && apiData?.latitude !== undefined) {
      visualCard = (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            ['Latitude', Number(apiData.latitude).toFixed(4)],
            ['Longitude', Number(apiData.longitude).toFixed(4)],
            ['Ketinggian', `${Number(apiData.altitude).toFixed(1)} km`],
            ['Kecepatan', `${Number(apiData.velocity).toFixed(0)} km/j`],
          ].map(([lbl, val]) => (
            <div key={lbl} className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800/80">
              <div className="text-xs text-slate-400">{lbl}</div>
              <div className="font-mono text-sm font-semibold text-cyan-200 mt-1 tabular-nums">{val}</div>
            </div>
          ))}
        </div>
      );
    }

    const formattedJson = JSON.stringify(apiData, null, 2);

    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Hasil respons {latencyMs !== null ? `· ${latencyMs} ms` : ''}</span>
          <div className="flex items-center gap-3">
            {visualCard && (
              <button type="button" onClick={() => setRawJsonOpen((o) => !o)} className="text-slate-300 hover:text-white cursor-pointer">
                {rawJsonOpen ? 'Sembunyikan JSON' : 'Lihat Raw JSON'}
              </button>
            )}
            <button type="button" onClick={() => copyText(formattedJson, 'raw-json')} className="text-cyan-300 hover:text-cyan-200 cursor-pointer">
              {copiedKey === 'raw-json' ? 'Disalin' : 'Salin JSON'}
            </button>
          </div>
        </div>
        {visualCard}
        {(!visualCard || rawJsonOpen) && (
          <pre className="p-4 rounded-xl bg-slate-950/85 border border-slate-800/80 font-mono text-xs text-cyan-100 overflow-x-auto max-h-80">
            {formattedJson}
          </pre>
        )}
      </div>
    );
  };

  return (
    <AnimatePresence>
      {tool && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="comic-panel-gold w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 py-4 bg-[#0B0B10] border-b-[2.5px] border-[#FFC93C] flex items-center justify-between gap-4 shrink-0">
              <div className="min-w-0">
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#F6EFE2] truncate">
                  {tool.name}
                </h2>
                <p className="font-mono text-[11px] text-[#FFC93C] truncate mt-0.5">{tool.unlimitedLabel} · {tool.mode === 'client' ? 'Lokal Instan' : tool.endpoint}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onToggleFavorite(tool.id)}
                  aria-label="Simpan favorit"
                  className={`p-2 border-2 transition-colors cursor-pointer ${
                    isFavorite
                      ? 'bg-[#FFC93C] border-[#0B0B10] text-[#0B0B10]'
                      : 'bg-[#1A1C2B] border-[#353852] text-[#D8CEBB] hover:border-[#FFC93C]'
                  }`}
                >
                  <Bookmark className={`w-4 h-4 ${isFavorite ? 'fill-[#0B0B10]' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup"
                  className="p-2 bg-[#1A1C2B] border-2 border-[#353852] text-[#F6EFE2] hover:border-[#FF4D4D] hover:text-[#FF4D4D] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Tabs (for server endpoints) */}
            {tool.mode !== 'client' && (
              <div className="px-6 pt-3 flex items-center gap-2 bg-[#10121C] border-b-2 border-[#2A2D42] shrink-0">
                <button
                  type="button"
                  onClick={() => setTab('run')}
                  className={`pb-2.5 px-3 text-xs font-bold border-b-[3px] transition-colors cursor-pointer ${
                    tab === 'run' ? 'border-[#FFC93C] text-[#FFC93C]' : 'border-transparent text-[#D8CEBB] hover:text-white'
                  }`}
                >
                  Coba Langsung
                </button>
                <button
                  type="button"
                  onClick={() => setTab('snippet')}
                  className={`pb-2.5 px-3 text-xs font-bold border-b-[3px] transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                    tab === 'snippet' ? 'border-[#FFC93C] text-[#FFC93C]' : 'border-transparent text-[#D8CEBB] hover:text-white'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>Kode API</span>
                </button>
              </div>
            )}

            {/* Body */}
            <div ref={bodyScrollRef} className="p-6 overflow-y-auto space-y-5 flex-1">
              <p className="text-sm text-slate-300 leading-relaxed">{tool.description}</p>

              {tab === 'run' && (
                <>
                  {tool.params.length > 0 && (
                    <form onSubmit={handleRunServerTool} className="space-y-3.5">
                      {tool.params.map((p) => (
                        <div key={p.name} className="space-y-1.5">
                          <label htmlFor={`param-${p.name}`} className="block text-xs font-medium text-slate-300">
                            {p.label}
                          </label>
                          {p.type === 'textarea' ? (
                            <textarea
                              id={`param-${p.name}`}
                              rows={3}
                              value={params[p.name] ?? ''}
                              onChange={(e) => setParams((prev) => ({ ...prev, [p.name]: e.target.value }))}
                              placeholder={p.placeholder}
                              className="glass-input w-full rounded-xl px-4 py-2.5 text-sm resize-y"
                              required={p.required}
                            />
                          ) : p.type === 'select' ? (
                            <select
                              id={`param-${p.name}`}
                              value={params[p.name] ?? p.defaultValue ?? ''}
                              onChange={(e) => setParams((prev) => ({ ...prev, [p.name]: e.target.value }))}
                              className="glass-input w-full rounded-xl px-4 py-2.5 text-sm"
                            >
                              {p.options?.map((opt) => (
                                <option key={opt.value} value={opt.value} className="bg-slate-900 text-slate-100">
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          ) : p.type === 'color' ? (
                            <div className="flex items-center gap-3">
                              <input
                                id={`param-${p.name}`}
                                type="color"
                                value={/^#[0-9a-fA-F]{6}$/.test(params[p.name] || '') ? params[p.name] : '#22d3ee'}
                                onChange={(e) => setParams((prev) => ({ ...prev, [p.name]: e.target.value }))}
                                className="w-12 h-10 rounded-lg bg-transparent border border-slate-700 cursor-pointer"
                              />
                              <input
                                type="text"
                                value={params[p.name] ?? ''}
                                onChange={(e) => setParams((prev) => ({ ...prev, [p.name]: e.target.value }))}
                                placeholder={p.placeholder}
                                className="glass-input flex-1 rounded-xl px-4 py-2 text-sm font-mono"
                              />
                            </div>
                          ) : (
                            <input
                              id={`param-${p.name}`}
                              type={p.type === 'number' ? 'number' : 'text'}
                              step={p.type === 'number' ? 'any' : undefined}
                              value={params[p.name] ?? ''}
                              onChange={(e) => setParams((prev) => ({ ...prev, [p.name]: e.target.value }))}
                              placeholder={p.placeholder}
                              className="glass-input w-full rounded-xl px-4 py-2.5 text-sm"
                              required={p.required}
                            />
                          )}
                        </div>
                      ))}

                      {tool.mode !== 'client' && (
                        <button
                          type="submit"
                          disabled={loading}
                          className="neon-cta px-6 py-2.5 rounded-xl text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                        >
                          <Play className="w-4 h-4" />
                          <span>{loading ? 'Memproses...' : 'Jalankan Tool'}</span>
                        </button>
                      )}
                    </form>
                  )}

                  {tool.params.length === 0 && tool.mode !== 'client' && (
                    <button
                      type="button"
                      onClick={() => handleRunServerTool()}
                      disabled={loading}
                      className="neon-cta px-6 py-2.5 rounded-xl text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <Play className="w-4 h-4" />
                      <span>{loading ? 'Memuat Data...' : 'Ambil Data Sekarang'}</span>
                    </button>
                  )}

                  {error && (
                    <div className="p-4 rounded-xl bg-rose-500/12 border border-rose-400/30 text-xs text-rose-200">
                      {error}
                    </div>
                  )}

                  {tool.mode === 'client' ? renderClientOutput() : renderServerOutput()}
                </>
              )}

              {tab === 'snippet' && snippets && (
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-950/70 border border-slate-800/80 w-fit">
                    {(['curl', 'js', 'python', 'php'] as const).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setSnippetLang(lang)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium uppercase cursor-pointer transition-colors ${
                          snippetLang === lang ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {lang}
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <pre className="p-4 rounded-xl bg-slate-950/90 border border-slate-800/80 font-mono text-xs text-cyan-100 overflow-x-auto leading-relaxed">
                      {snippets[snippetLang]}
                    </pre>
                    <button
                      type="button"
                      onClick={() => copyText(snippets[snippetLang], 'snippet')}
                      className="absolute top-3 right-3 px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-white cursor-pointer"
                    >
                      {copiedKey === 'snippet' ? 'Disalin' : 'Salin'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

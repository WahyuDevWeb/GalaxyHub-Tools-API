import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  Code2,
  Copy,
  Download,
  Loader2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { NEXA_BASELINE_SNIPPETS, type NexaSnippetItem } from '../data/nexaSnippets';
import { UpdateCheckerBar } from './UpdateCheckerBar';

interface CodeSnippetsViewProps {
  authHeader: string;
  isAdmin?: boolean;
  embedded?: boolean;
  onCatalogUpdated?: () => void;
}

export function CodeSnippetsView({
  authHeader,
  isAdmin = false,
  embedded = false,
  onCatalogUpdated,
}: CodeSnippetsViewProps) {
  const [items, setItems] = useState<NexaSnippetItem[]>(NEXA_BASELINE_SNIPPETS);
  const [categories, setCategories] = useState<string[]>(() => {
    const map = new Map<string, number>();
    NEXA_BASELINE_SNIPPETS.forEach((s) => map.set(s.category, (map.get(s.category) || 0) + 1));
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([c]) => c);
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);

  // Modal state
  const [active, setActive] = useState<NexaSnippetItem | null>(null);
  const [codeLoading, setCodeLoading] = useState(false);
  const [codeError, setCodeError] = useState('');
  const [codeContent, setCodeContent] = useState('');
  const [copied, setCopied] = useState(false);

  const buildHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { 'X-Requested-With': 'GalaxyHub' };
    if (authHeader) h.Authorization = authHeader;
    return h;
  }, [authHeader]);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const resp = await fetch('/api/snippets/catalog', {
        credentials: 'same-origin',
        headers: buildHeaders(),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.ok === false) {
        setError(data.error || 'Gagal memuat Snippet Library NexaDev.');
        return;
      }
      if (Array.isArray(data.items)) {
        setItems(data.items as NexaSnippetItem[]);
      }
      if (Array.isArray(data.categories)) {
        setCategories(data.categories as string[]);
      }
      if (data.lastSyncAt) setLastSyncAt(String(data.lastSyncAt));
    } catch {
      setError('Gagal terhubung ke server Snippet Library.');
    } finally {
      setLoading(false);
    }
  }, [buildHeaders]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const openSnippet = async (item: NexaSnippetItem) => {
    setActive(item);
    setCodeContent('');
    setCodeError('');
    setCopied(false);
    setCodeLoading(true);
    try {
      const qs = new URLSearchParams({ slug: item.slug });
      const resp = await fetch(`/api/snippets/detail?${qs.toString()}`, {
        credentials: 'same-origin',
        headers: buildHeaders(),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.ok === false) {
        setCodeError(data.error || 'Gagal mengambil kode snippet.');
        return;
      }
      setCodeContent(String(data.code || ''));
    } catch {
      setCodeError('Koneksi gagal saat memuat kode.');
    } finally {
      setCodeLoading(false);
    }
  };

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActive(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);

  const handleCopy = () => {
    if (!codeContent) return;
    navigator.clipboard?.writeText(codeContent).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleDownload = () => {
    if (!active || !codeContent) return;
    const blob = new Blob([codeContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = active.slug || 'snippet.js';
    a.click();
    URL.revokeObjectURL(url);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (catFilter !== 'all' && it.category !== catFilter) return false;
      if (!q) return true;
      return (
        it.title.toLowerCase().includes(q) ||
        it.slug.toLowerCase().includes(q) ||
        it.category.toLowerCase().includes(q) ||
        it.description.toLowerCase().includes(q)
      );
    });
  }, [items, catFilter, query]);

  return (
    <div className="space-y-6">
      {/* Header */}
      {embedded ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-[#52504A] font-medium">
            {items.length} snippet dari <span className="font-mono font-bold text-[#0A0A0A]">code.nexadev.my.id/?view=snippets</span> siap salin &amp; unduh.
          </p>
          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-72">
              <Search className="w-4 h-4 text-[#0A0A0A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari snippet / scraper..."
                className="manga-input w-full pl-9 pr-3.5 py-2 text-sm font-medium"
              />
            </div>
            <button
              type="button"
              onClick={loadCatalog}
              disabled={loading}
              className="manga-btn-paper p-2 cursor-pointer shrink-0 disabled:opacity-50"
              title="Muat ulang daftar snippet"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b-[3px] border-[#0A0A0A] pb-5">
          <div className="space-y-1.5">
            <div className="inline-block manga-stamp px-2.5 py-0.5 text-[10px] mb-1">
              SNIPPET LIBRARY · NEXA CODE
            </div>
            <h1 className="font-display text-3xl sm:text-4xl text-[#0A0A0A] leading-tight">
              Pustaka Snippet ({items.length})
            </h1>
            <p className="text-sm text-[#52504A] max-w-2xl font-medium">
              Seluruh koleksi snippet dari <span className="font-mono font-bold text-[#0A0A0A]">code.nexadev.my.id/?view=snippets</span> — siap pakai untuk Downloader, Canvas, Search, Komik, AI, Stalker, dan Tools.
            </p>
          </div>

          <div className="flex items-center gap-2.5 w-full lg:w-auto">
            <div className="relative flex-1 lg:w-72">
              <Search className="w-4 h-4 text-[#0A0A0A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari snippet (mis. ai, tiktok, komik)..."
                className="manga-input w-full pl-9 pr-3.5 py-2.5 text-sm font-medium"
              />
            </div>
            <button
              type="button"
              onClick={loadCatalog}
              disabled={loading}
              className="manga-btn-paper p-2.5 cursor-pointer shrink-0 disabled:opacity-50"
              title="Muat ulang daftar snippet"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      )}

      {/* Live Check Update & Sync Bar */}
      <UpdateCheckerBar
        authHeader={authHeader}
        isAdmin={isAdmin}
        lastSyncAt={lastSyncAt}
        compact={embedded}
        onUpdated={() => {
          loadCatalog();
          onCatalogUpdated?.();
        }}
      />

      {/* Category filter strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 max-w-full">
          <button
            type="button"
            onClick={() => setCatFilter('all')}
            className={`px-3.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border-2 border-[#0A0A0A] shadow-[2px_2px_0px_#0A0A0A] ${
              catFilter === 'all' ? 'bg-[#D61F26] text-white' : 'bg-[#FFFFFF] text-[#0A0A0A] hover:bg-[#ECEAE3]'
            }`}
          >
            Semua ({items.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`px-3.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border-2 border-[#0A0A0A] shadow-[2px_2px_0px_#0A0A0A] ${
                catFilter === cat ? 'bg-[#0A0A0A] text-[#FAF8F3]' : 'bg-[#FFFFFF] text-[#0A0A0A] hover:bg-[#ECEAE3]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="font-mono text-xs text-[#52504A] tabular-nums shrink-0">
          {filtered.length} hasil
        </div>
      </div>

      {/* Body States */}
      {loading && items.length === 0 ? (
        <div className="manga-panel p-14 text-center flex items-center justify-center gap-2.5 text-sm font-mono font-bold text-[#0A0A0A]">
          <Loader2 className="w-5 h-5 animate-spin text-[#D61F26]" />
          <span>Mengambil Snippet Library...</span>
        </div>
      ) : error && items.length === 0 ? (
        <div className="manga-panel p-8 bg-[#D61F26] text-white space-y-3">
          <div className="font-display text-lg">Gagal Memuat Snippet Library</div>
          <p className="text-sm">{error}</p>
          <button
            type="button"
            onClick={loadCatalog}
            className="bg-white text-[#0A0A0A] border-2 border-[#0A0A0A] px-4 py-2 text-xs font-bold cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="manga-panel p-12 text-center space-y-3">
          <p className="text-sm text-[#52504A] font-medium">Tidak ada snippet yang cocok dengan filter Anda.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCatFilter('all');
            }}
            className="manga-btn-ink px-5 py-2 text-xs cursor-pointer"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => openSnippet(item)}
              className="manga-card p-5 text-left flex flex-col justify-between gap-4 cursor-pointer"
            >
              <div className="space-y-2 min-w-0">
                <div className="text-[11px] font-mono text-[#52504A] flex items-center gap-1.5">
                  <span className="font-bold text-[#0A0A0A]">SN.{String(idx + 1).padStart(2, '0')}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold text-[#D61F26] uppercase">{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.language}</span>
                </div>
                <h3 className="font-display text-base sm:text-lg text-[#0A0A0A] leading-snug truncate">
                  {item.title}
                </h3>
                <p className="text-xs text-[#52504A] leading-relaxed line-clamp-2 font-medium">
                  {item.description}
                </p>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#0A0A0A]/20 text-xs">
                <span className="font-mono text-[11px] text-[#52504A] truncate">{item.slug}</span>
                <span className="font-display text-xs text-[#0A0A0A] inline-flex items-center gap-1 shrink-0">
                  <Code2 className="w-3.5 h-3.5 text-[#D61F26]" />
                  <span>KODE</span>
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Snippet Code Viewer Modal */}
      <AnimatePresence>
        {active && (
          <div
            className="fixed inset-0 z-50 bg-[#0A0A0A]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
            role="dialog"
            aria-modal="true"
            onClick={() => setActive(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl max-h-[90dvh] manga-panel bg-[#FAF8F3] flex flex-col overflow-hidden"
            >
              <div className="bg-[#0A0A0A] text-[#FAF8F3] px-5 py-4 flex items-start justify-between gap-4 border-b-[3px] border-[#0A0A0A] shrink-0">
                <div className="min-w-0 space-y-1">
                  <div className="font-mono text-[11px] text-[#FF6B6B] font-bold">
                    {active.category} · {active.language} · {active.slug}
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl truncate">{active.title}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActive(null)}
                  aria-label="Tutup kode"
                  className="p-2 border border-white/40 text-white hover:bg-[#D61F26] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-5 py-3 bg-[#ECEAE3] border-b-2 border-[#0A0A0A] flex flex-wrap items-center justify-between gap-3 shrink-0">
                <p className="text-xs text-[#35332E] font-medium line-clamp-1 flex-1 min-w-[200px]">
                  {active.description}
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={!codeContent}
                    onClick={handleCopy}
                    className="manga-btn-ink px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Disalin' : 'Salin Kode'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!codeContent}
                    onClick={handleDownload}
                    className="manga-btn-paper px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-auto bg-[#0A0A0A] p-4 sm:p-5">
                {codeLoading ? (
                  <div className="py-16 flex items-center justify-center gap-2 text-xs font-mono text-[#DCDAD2]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#D61F26]" />
                    <span>Mengambil isi kode dari Nexa Code Library...</span>
                  </div>
                ) : codeError ? (
                  <div className="p-4 bg-[#D61F26] text-white text-xs font-bold border-2 border-white">
                    {codeError}
                  </div>
                ) : (
                  <pre className="font-mono text-xs leading-relaxed text-[#FAF8F3] whitespace-pre overflow-x-auto">
                    {codeContent}
                  </pre>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

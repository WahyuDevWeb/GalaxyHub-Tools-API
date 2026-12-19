import { useState } from 'react';
import { Check, Copy, KeyRound, Play, RefreshCw } from 'lucide-react';
import { TOOLS_CATALOG, type ToolDef } from '../data/toolsCatalog';

interface ApiDocsViewProps {
  apiKey: string;
  onRegenerateKey: () => void;
  onOpenTool: (tool: ToolDef) => void;
}

export function ApiDocsView({ apiKey, onRegenerateKey, onOpenTool }: ApiDocsViewProps) {
  const [copied, setCopied] = useState(false);
  const [filter, setFilter] = useState<'all' | 'proxy' | 'ai'>('all');
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://your-app.vercel.app';

  const apiEndpoints = TOOLS_CATALOG.filter(
    (t) => t.mode !== 'client' && (filter === 'all' || t.mode === filter)
  );

  const handleCopyKey = () => {
    navigator.clipboard?.writeText(apiKey).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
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

      {/* Segmented filter */}
      <div className="flex items-center gap-2 flex-wrap">
        {[
          { id: 'all', label: 'Semua Endpoint' },
          { id: 'proxy', label: 'Public Proxy API' },
          { id: 'ai', label: 'AI Studio API' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id as 'all' | 'proxy' | 'ai')}
            className={`px-4 py-2 text-xs font-bold cursor-pointer whitespace-nowrap transition-all ${
              filter === item.id ? 'comic-btn-gold' : 'comic-btn-dark'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* High-contrast comic endpoints ledger */}
      <div className="comic-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#0B0B10] text-xs font-mono text-[#FFC93C] border-b-2 border-[#FFC93C]">
              <tr>
                <th className="py-3 px-4 text-left font-bold">METHOD</th>
                <th className="py-3 px-4 text-left font-bold">ENDPOINT</th>
                <th className="py-3 px-4 text-left font-bold">NAMA TOOL</th>
                <th className="py-3 px-4 text-left font-bold">KATEGORI</th>
                <th className="py-3 px-4 text-right font-bold">AKSI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A2D42]">
              {apiEndpoints.map((ep) => (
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
                  <td className="py-3 px-4 font-semibold text-white whitespace-nowrap">{ep.name}</td>
                  <td className="py-3 px-4 text-xs text-[#D8CEBB] capitalize whitespace-nowrap">{ep.category}</td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onOpenTool(ep)}
                      className="comic-btn-gold px-3 py-1 text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                      <span>Tes</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

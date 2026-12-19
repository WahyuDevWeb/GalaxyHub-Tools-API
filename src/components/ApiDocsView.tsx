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
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
          Dokumentasi REST API
        </h2>
        <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
          Gunakan API key pribadi Anda untuk memanggil seluruh endpoint publik gratis maupun AI Studio langsung dari bot WhatsApp, Telegram, website, atau skrip backend.
        </p>
      </div>

      {/* Personal API Key Card */}
      <div className="glass-panel rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <KeyRound className="w-3.5 h-3.5 text-cyan-300" />
            <span>API Key Pribadi Anda · Base URL: {origin}</span>
          </div>
          <code className="block font-mono text-sm sm:text-base text-cyan-200 break-all">
            {apiKey}
          </code>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyKey}
            className="px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-xs font-medium text-white inline-flex items-center gap-2 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-cyan-300" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Disalin' : 'Salin Key'}</span>
          </button>
          <button
            type="button"
            onClick={onRegenerateKey}
            className="px-4 py-2 rounded-xl bg-slate-900/80 border border-slate-700/80 hover:border-violet-400/40 text-xs font-medium text-slate-200 inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Rotasi</span>
          </button>
        </div>
      </div>

      {/* Segmented filter */}
      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-950/70 border border-slate-800/80 w-fit">
        {[
          { id: 'all', label: 'Semua Endpoint' },
          { id: 'proxy', label: 'Public Proxy API' },
          { id: 'ai', label: 'AI Studio API' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id as 'all' | 'proxy' | 'ai')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
              filter === item.id ? 'bg-cyan-500/20 text-cyan-100' : 'text-slate-400 hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Endpoints table */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-950/75 text-xs text-slate-400 border-b border-slate-800/80">
              <tr>
                <th className="py-3 px-4 text-left font-medium">Method</th>
                <th className="py-3 px-4 text-left font-medium">Endpoint</th>
                <th className="py-3 px-4 text-left font-medium">Nama Tool</th>
                <th className="py-3 px-4 text-left font-medium">Kategori</th>
                <th className="py-3 px-4 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {apiEndpoints.map((ep) => (
                <tr key={ep.id} className="hover:bg-slate-800/25 transition-colors">
                  <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                    <span className={ep.method === 'POST' ? 'text-violet-300' : 'text-cyan-300'}>
                      {ep.method || 'GET'}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-200 whitespace-nowrap">
                    {ep.endpoint}
                  </td>
                  <td className="py-3 px-4 text-white whitespace-nowrap">{ep.name}</td>
                  <td className="py-3 px-4 text-xs text-slate-400 capitalize whitespace-nowrap">{ep.category}</td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onOpenTool(ep)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-300 hover:text-cyan-200 cursor-pointer"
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

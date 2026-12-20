import {
  NEXA_API_BASE,
  NEXA_DASHBOARD_URL,
  NEXA_ENDPOINTS,
  NEXA_FOLDERS,
  type NexaEndpointDef,
} from './nexaEndpoints';

export type ToolCategoryId =
  | 'ai'
  | 'downloader'
  | 'tools'
  | 'search'
  | 'anime'
  | 'canvas'
  | 'islami'
  | 'berita'
  | 'info'
  | 'random'
  | 'smm';

export interface ToolParam {
  name: string;
  label: string;
  type: 'text' | 'url' | 'number';
  required?: boolean;
  placeholder?: string;
  defaultValue?: string;
}

export interface ToolDef {
  id: string;
  name: string;
  description: string;
  category: ToolCategoryId;
  folder: string;
  subfolder: string;
  mode: 'nexa';
  method: 'GET' | 'POST';
  endpoint: string; // Our backend proxy endpoint (/api/nexa/proxy?id=...)
  upstreamPath: string; // Original path on https://api.nexadev.my.id
  upstreamUrl: string; // Full URL reference on https://api.nexadev.my.id
  outputType: '' | 'image' | 'binary-png' | 'mp4' | 'video' | 'mp3' | string;
  needKey: boolean;
  keyParam: string;
  keyDesc: string;
  params: ToolParam[];
  unlimitedLabel: string;
}

function folderToCategoryId(folder: string): ToolCategoryId {
  const key = folder.trim().toLowerCase();
  const allowed: ToolCategoryId[] = [
    'ai',
    'downloader',
    'tools',
    'search',
    'anime',
    'canvas',
    'islami',
    'berita',
    'info',
    'random',
    'smm',
  ];
  return allowed.includes(key as ToolCategoryId) ? (key as ToolCategoryId) : 'tools';
}

function paramInputType(name: string, rawType: string): 'text' | 'url' | 'number' {
  const n = name.toLowerCase();
  if (n.includes('url') || n.includes('link')) return 'url';
  if (n === 'page' || n === 'quantity' || n === 'surah' || n === 'surat' || n === 'ayat' || rawType === 'number') {
    return 'number';
  }
  return 'text';
}

function humanizeParamLabel(name: string): string {
  const map: Record<string, string> = {
    q: 'Query / Kata Kunci',
    query: 'Query Pencarian',
    text: 'Teks / Prompt',
    url: 'URL / Tautan',
    username: 'Username',
    surah: 'Nomor Surah (1-114)',
    surat: 'Nomor Surat (1-114)',
    ayat: 'Nomor Ayat',
    slug: 'Slug Komik / Chapter',
    page: 'Halaman',
    nickname1: 'Nickname 1',
    nickname2: 'Nickname 2',
    reaction: 'Emoji Reaksi',
    email: 'Alamat Email',
    link: 'Link Verifikasi',
    quantity: 'Jumlah',
    mode: 'Mode',
    resolusi: 'Resolusi (2/4)',
    type: 'Tipe (video/audio)',
    quality: 'Kualitas (720p)',
    id: 'User ID',
    zone: 'Zone / Server ID',
    device: 'Device (desktop/tablet/phone)',
    targetCountry: 'Kode Negara (mis. IN/US/ID)',
  };
  return map[name] || name.charAt(0).toUpperCase() + name.slice(1);
}

export function mapNexaEndpointToTool(ep: NexaEndpointDef): ToolDef {
  return {
    id: ep.id,
    name: ep.name,
    description: ep.description,
    category: folderToCategoryId(ep.folder),
    folder: ep.folder,
    subfolder: ep.subfolder,
    mode: 'nexa',
    method: ep.method,
    endpoint: `/api/nexa/proxy?id=${encodeURIComponent(ep.id)}`,
    upstreamPath: ep.path,
    upstreamUrl: `${NEXA_API_BASE}${ep.path}`,
    outputType: ep.outputType,
    needKey: ep.needKey,
    keyParam: ep.keyParam || 'key',
    keyDesc: 'API Key dari menu Create API Key',
    params: ep.params.map((p) => ({
      name: p.name,
      label: humanizeParamLabel(p.name),
      type: paramInputType(p.name, p.type),
      required: p.required,
      placeholder: p.placeholder,
      defaultValue: p.defaultValue,
    })),
    unlimitedLabel: ep.needKey ? 'Butuh API Key' : 'Gratis · Tanpa Key',
  };
}

export const CATEGORIES: Array<{ id: 'all' | ToolCategoryId; label: string; shortLabel: string }> = [
  { id: 'all', label: 'Semua Endpoint', shortLabel: 'Semua' },
  ...NEXA_FOLDERS.map((folder) => ({
    id: folderToCategoryId(folder),
    label: folder,
    shortLabel: folder,
  })),
];

// Strictly synced 1-to-1 with https://api.nexadev.my.id/
export const TOOLS_CATALOG: ToolDef[] = NEXA_ENDPOINTS.map(mapNexaEndpointToTool);

export { NEXA_API_BASE, NEXA_DASHBOARD_URL, NEXA_ENDPOINTS };

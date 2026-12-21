import {
  NEXA_API_BASE,
  NEXA_CODE_BASE,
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
  | 'mlbb'
  | 'uploader'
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
  upstreamPath: string;
  upstreamUrl: string;
  outputType: '' | 'image' | 'binary-png' | 'mp4' | 'video' | 'mp3' | string;
  needKey: boolean;
  keyParam: string;
  keyDesc: string;
  params: ToolParam[];
  unlimitedLabel: string;
}

const ALLOWED_CATEGORIES: ToolCategoryId[] = [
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
  'mlbb',
  'uploader',
  'smm',
];

export function folderToCategoryId(folder: string): ToolCategoryId {
  const key = (folder || 'tools').trim().toLowerCase();
  return ALLOWED_CATEGORIES.includes(key as ToolCategoryId) ? (key as ToolCategoryId) : 'tools';
}

function paramInputType(name: string, rawType: string): 'text' | 'url' | 'number' {
  const n = name.toLowerCase();
  if (n.includes('url') || n.includes('link')) return 'url';
  if (
    n === 'page' ||
    n === 'quantity' ||
    n === 'surah' ||
    n === 'surat' ||
    n === 'ayat' ||
    rawType === 'number'
  ) {
    return 'number';
  }
  return 'text';
}

function humanizeParamLabel(name: string): string {
  const map: Record<string, string> = {
    q: 'Query / Kata Kunci',
    query: 'Query Pencarian',
    text: 'Teks / Prompt',
    prompt: 'Prompt / Instruksi',
    title: 'Judul',
    style: 'Gaya / Genre',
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

export function sanitizePublicText(input: string): string {
  if (!input) return '';
  return input
    .replace(/https?:\/\/(?:[a-z0-9-]+\.)*nexadev\.my\.id[^\s)'"]*/gi, '')
    .replace(/\b(?:[a-z0-9-]+\.)*nexadev\.my\.id(?:\/[^\s)'"]*)?\b/gi, 'server')
    .replace(/\bnexadev\b/gi, 'GalaxyHub')
    .replace(/\bnexa\s*(?:code|api)\b/gi, 'GalaxyHub')
    .replace(/\bnexa\b/gi, 'server')
    .replace(/\(\s*\/home\s*\)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function mapNexaEndpointToTool(ep: NexaEndpointDef): ToolDef {
  return {
    id: ep.id,
    name: sanitizePublicText(ep.name) || ep.name,
    description: sanitizePublicText(ep.description) || `Endpoint ${ep.folder} GalaxyHub.`,
    category: folderToCategoryId(ep.folder),
    folder: ep.folder,
    subfolder: ep.subfolder || '',
    mode: 'nexa',
    method: ep.method,
    endpoint: `/api/gateway/proxy?id=${encodeURIComponent(ep.id)}`,
    upstreamPath: ep.path,
    upstreamUrl: '',
    outputType: ep.outputType || '',
    needKey: Boolean(ep.needKey),
    keyParam: ep.keyParam || 'key',
    keyDesc: ep.needKey
      ? 'Menggunakan 1 jalur API Key server GalaxyHub'
      : 'Gratis 100% publik tanpa API key',
    params: (ep.params || []).map((p) => ({
      name: p.name,
      label: humanizeParamLabel(p.name),
      type: paramInputType(p.name, p.type),
      required: Boolean(p.required),
      placeholder: sanitizePublicText(p.placeholder || ''),
      defaultValue: p.defaultValue || '',
    })),
    unlimitedLabel: ep.needKey ? 'API Key Server' : 'Gratis · Publik',
  };
}

export function buildCategories(folders: string[]): Array<{
  id: 'all' | ToolCategoryId;
  label: string;
  shortLabel: string;
}> {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const f of folders) {
    const clean = (f || '').trim();
    if (!clean) continue;
    const id = folderToCategoryId(clean);
    if (!seen.has(id)) {
      seen.add(id);
      unique.push(clean);
    }
  }
  return [
    { id: 'all', label: 'Semua Endpoint', shortLabel: 'Semua' },
    ...unique.map((folder) => ({
      id: folderToCategoryId(folder),
      label: folder,
      shortLabel: folder,
    })),
  ];
}

export const CATEGORIES = buildCategories(NEXA_FOLDERS);

// Baseline full catalog: ALL 145 endpoints across 13 categories from api.nexadev.my.id
export const TOOLS_CATALOG: ToolDef[] = NEXA_ENDPOINTS.map(mapNexaEndpointToTool);

export { NEXA_API_BASE, NEXA_CODE_BASE, NEXA_DASHBOARD_URL, NEXA_ENDPOINTS, NEXA_FOLDERS };

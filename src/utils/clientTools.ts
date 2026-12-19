export function formatJson(input: string, indent = 2): { ok: boolean; output: string; error?: string } {
  try {
    const parsed = JSON.parse(input);
    return { ok: true, output: JSON.stringify(parsed, null, indent) };
  } catch (err) {
    return { ok: false, output: '', error: err instanceof Error ? err.message : 'JSON tidak valid.' };
  }
}

export function encodeBase64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

export function decodeBase64(input: string): { ok: boolean; output: string; error?: string } {
  try {
    const cleaned = input.trim().replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(cleaned);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return { ok: true, output: new TextDecoder().decode(bytes) };
  } catch {
    return { ok: false, output: '', error: 'String Base64 tidak valid.' };
  }
}

export function decodeJwt(token: string): { ok: boolean; header?: unknown; payload?: unknown; signature?: string; error?: string } {
  try {
    const parts = token.trim().split('.');
    if (parts.length !== 3) {
      return { ok: false, error: 'JWT harus terdiri dari 3 bagian (header.payload.signature).' };
    }
    const header = decodeBase64(parts[0]);
    const payload = decodeBase64(parts[1]);
    if (!header.ok || !payload.ok) {
      return { ok: false, error: 'Gagal mendecode Base64URL pada token.' };
    }
    return {
      ok: true,
      header: JSON.parse(header.output),
      payload: JSON.parse(payload.output),
      signature: parts[2],
    };
  } catch {
    return { ok: false, error: 'Format JWT tidak valid.' };
  }
}

export async function computeHashes(text: string): Promise<Record<string, string>> {
  const data = new TextEncoder().encode(text);
  const algos: Array<{ key: string; subtle: AlgorithmIdentifier }> = [
    { key: 'SHA-1', subtle: 'SHA-1' },
    { key: 'SHA-256', subtle: 'SHA-256' },
    { key: 'SHA-384', subtle: 'SHA-384' },
    { key: 'SHA-512', subtle: 'SHA-512' },
  ];
  const entries = await Promise.all(
    algos.map(async ({ key, subtle }) => {
      const digest = await crypto.subtle.digest(subtle, data);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return [key, hex] as const;
    })
  );
  return Object.fromEntries(entries);
}

export function generateUuidList(count = 5, prefix = ''): string[] {
  const n = Math.max(1, Math.min(50, count));
  return Array.from({ length: n }, () => {
    const id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    return prefix ? `${prefix}${id}` : id;
  });
}

export function generateStrongPassword(
  length = 20,
  opts = { upper: true, lower: true, numbers: true, symbols: true }
): { password: string; entropyBits: number; strength: string } {
  let pool = '';
  if (opts.lower) pool += 'abcdefghijklmnopqrstuvwxyz';
  if (opts.upper) pool += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (opts.numbers) pool += '0123456789';
  if (opts.symbols) pool += '!@#$%^&*()-_=+[]{}';
  if (!pool) pool = 'abcdefghijklmnopqrstuvwxyz0123456789';

  const safeLen = Math.max(6, Math.min(64, length));
  const randomValues = new Uint32Array(safeLen);
  crypto.getRandomValues(randomValues);
  const password = Array.from(randomValues, (v) => pool[v % pool.length]).join('');
  const entropyBits = Math.round(safeLen * Math.log2(pool.length));
  const strength =
    entropyBits >= 96 ? 'Sangat Kuat' : entropyBits >= 64 ? 'Kuat' : entropyBits >= 44 ? 'Cukup' : 'Lemah';
  return { password, entropyBits, strength };
}

export function computeLineDiff(left: string, right: string): Array<{ type: 'same' | 'add' | 'remove'; text: string; lineNo: number }> {
  const a = left.split('\n');
  const b = right.split('\n');
  const max = Math.max(a.length, b.length);
  const rows: Array<{ type: 'same' | 'add' | 'remove'; text: string; lineNo: number }> = [];
  for (let i = 0; i < max; i++) {
    const la = a[i];
    const lb = b[i];
    if (la === lb) {
      rows.push({ type: 'same', text: la ?? '', lineNo: i + 1 });
    } else {
      if (la !== undefined) rows.push({ type: 'remove', text: la, lineNo: i + 1 });
      if (lb !== undefined) rows.push({ type: 'add', text: lb, lineNo: i + 1 });
    }
  }
  return rows;
}

export function convertCase(text: string): Record<string, string> {
  const words = text
    .trim()
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const lower = words.map((w) => w.toLowerCase());
  return {
    UPPERCASE: text.toUpperCase(),
    lowercase: text.toLowerCase(),
    'Title Case': lower.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
    camelCase: lower.map((w, i) => (i === 0 ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(''),
    PascalCase: lower.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(''),
    snake_case: lower.join('_'),
    'kebab-case': lower.join('-'),
    CONSTANT_CASE: lower.join('_').toUpperCase(),
    slug: text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, ''),
  };
}

export function analyzeText(text: string) {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const chars = text.length;
  const charsNoSpace = text.replace(/\s/g, '').length;
  const lines = text ? text.split('\n').length : 0;
  const paragraphs = text.trim() ? text.trim().split(/\n\s*\n/).length : 0;
  const sentences = text.trim() ? text.split(/[.!?]+/).filter((s) => s.trim().length > 0).length : 0;
  const readMinutes = Math.max(0, Math.ceil(words / 200));
  return { words, chars, charsNoSpace, lines, paragraphs, sentences, readMinutes };
}

const FONT_MAPS: Array<{ name: string; fn: (c: string) => string }> = [
  {
    name: 'Bold Sans',
    fn: (c) => {
      const code = c.charCodeAt(0);
      if (code >= 65 && code <= 90) return String.fromCodePoint(0x1d5d4 + code - 65);
      if (code >= 97 && code <= 122) return String.fromCodePoint(0x1d5ee + code - 97);
      if (code >= 48 && code <= 57) return String.fromCodePoint(0x1d7ec + code - 48);
      return c;
    },
  },
  {
    name: 'Italic Sans',
    fn: (c) => {
      const code = c.charCodeAt(0);
      if (code >= 65 && code <= 90) return String.fromCodePoint(0x1d608 + code - 65);
      if (code >= 97 && code <= 122) return String.fromCodePoint(0x1d622 + code - 97);
      return c;
    },
  },
  {
    name: 'Bold Script',
    fn: (c) => {
      const code = c.charCodeAt(0);
      if (code >= 65 && code <= 90) return String.fromCodePoint(0x1d4d0 + code - 65);
      if (code >= 97 && code <= 122) return String.fromCodePoint(0x1d4ea + code - 97);
      return c;
    },
  },
  {
    name: 'Monospace',
    fn: (c) => {
      const code = c.charCodeAt(0);
      if (code >= 65 && code <= 90) return String.fromCodePoint(0x1d670 + code - 65);
      if (code >= 97 && code <= 122) return String.fromCodePoint(0x1d68a + code - 97);
      if (code >= 48 && code <= 57) return String.fromCodePoint(0x1d7f6 + code - 48);
      return c;
    },
  },
  {
    name: 'Bubble Circle',
    fn: (c) => {
      const code = c.charCodeAt(0);
      if (code >= 65 && code <= 90) return String.fromCodePoint(0x24b6 + code - 65);
      if (code >= 97 && code <= 122) return String.fromCodePoint(0x24d0 + code - 97);
      return c;
    },
  },
  {
    name: 'Fullwidth Vapor',
    fn: (c) => {
      const code = c.charCodeAt(0);
      if (code >= 33 && code <= 126) return String.fromCodePoint(0xff01 + code - 33);
      return c;
    },
  },
  {
    name: 'Small Caps',
    fn: (c) => {
      const map: Record<string, string> = {
        a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ',
        j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ',
        s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ',
      };
      return map[c.toLowerCase()] || c;
    },
  },
  {
    name: 'Strikethrough',
    fn: (c) => (c === ' ' ? ' ' : `${c}\u0336`),
  },
];

export function generateFancyFonts(text: string): Array<{ style: string; value: string }> {
  const safe = text.slice(0, 180);
  return FONT_MAPS.map((m) => ({
    style: m.name,
    value: Array.from(safe, m.fn).join(''),
  }));
}

export function hexToColorInfo(hex: string) {
  const clean = hex.trim().replace(/^#/, '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);

  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn: h = (gn - bn) / d + (gn < bn ? 6 : 0); break;
      case gn: h = (bn - rn) / d + 2; break;
      case bn: h = (rn - gn) / d + 4; break;
    }
    h /= 6;
  }

  return {
    hex: `#${full.toUpperCase()}`,
    rgb: `rgb(${r}, ${g}, ${b})`,
    hsl: `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`,
    cmyk: (() => {
      const k = 1 - Math.max(rn, gn, bn);
      if (k === 1) return 'cmyk(0%, 0%, 0%, 100%)';
      const c = Math.round(((1 - rn - k) / (1 - k)) * 100);
      const m = Math.round(((1 - gn - k) / (1 - k)) * 100);
      const y = Math.round(((1 - bn - k) / (1 - k)) * 100);
      return `cmyk(${c}%, ${m}%, ${y}%, ${Math.round(k * 100)}%)`;
    })(),
    r,
    g,
    b,
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function generateColorPalette(baseHex: string): string[] {
  const info = hexToColorInfo(baseHex) || hexToColorInfo('#22D3EE')!;
  const hslToHex = (h: number, s: number, l: number) => {
    const hh = ((h % 360) + 360) % 360;
    const ss = Math.max(0, Math.min(100, s)) / 100;
    const ll = Math.max(0, Math.min(100, l)) / 100;
    const c = (1 - Math.abs(2 * ll - 1)) * ss;
    const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
    const m = ll - c / 2;
    let r = 0, g = 0, b = 0;
    if (hh < 60) [r, g, b] = [c, x, 0];
    else if (hh < 120) [r, g, b] = [x, c, 0];
    else if (hh < 180) [r, g, b] = [0, c, x];
    else if (hh < 240) [r, g, b] = [0, x, c];
    else if (hh < 300) [r, g, b] = [x, 0, c];
    else [r, g, b] = [c, 0, x];
    const toHex = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
  };
  return [
    hslToHex(info.h, info.s, Math.max(12, info.l - 28)),
    hslToHex(info.h, info.s, info.l),
    hslToHex((info.h + 38) % 360, Math.min(95, info.s + 8), info.l),
    hslToHex((info.h + 150) % 360, info.s, Math.min(72, info.l + 6)),
    hslToHex((info.h + 210) % 360, info.s, Math.min(84, info.l + 18)),
  ];
}

export function calculateQiblaBearing(lat: number, lon: number): number {
  const kaabaLat = (21.4225 * Math.PI) / 180;
  const kaabaLon = (39.8262 * Math.PI) / 180;
  const userLat = (lat * Math.PI) / 180;
  const dLon = kaabaLon - (lon * Math.PI) / 180;
  const y = Math.sin(dLon) * Math.cos(kaabaLat);
  const x = Math.cos(userLat) * Math.sin(kaabaLat) - Math.sin(userLat) * Math.cos(kaabaLat) * Math.cos(dLon);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function buildLoremIpsum(paragraphs = 3): string {
  const pool = [
    'Langit malam bertabur bintang menghadirkan inspirasi bagi para pengembang yang terus berkarya menciptakan layanan web cepat, modern, dan bermanfaat.',
    'Setiap baris kode ditulis dengan struktur yang rapi sehingga aplikasi mudah dikembangkan, ringan diakses dari perangkat mana pun, dan minim jeda.',
    'Integrasi REST API terbuka mempermudah proses otomasi aplikasi, pengolahan data publik, serta penyajian informasi waktu nyata bagi pengguna.',
    'Antarmuka kaca transparan dengan pencahayaan lembut memberikan kenyamanan visual saat membaca dokumentasi maupun mencoba berbagai utilitas.',
    'Keamanan akses dimulai dari verifikasi email nyata sehingga komunitas tetap bersih dan setiap pengguna memiliki ruang kerja pribadi yang aman.',
  ];
  const n = Math.max(1, Math.min(10, paragraphs));
  return Array.from({ length: n }, (_, i) => pool[i % pool.length]).join('\n\n');
}

export function convertBase(value: string, fromBase: number): Record<string, string> | null {
  const clean = value.trim();
  if (!clean) return null;
  const dec = parseInt(clean, fromBase);
  if (Number.isNaN(dec)) return null;
  return {
    BIN: dec.toString(2),
    OCT: dec.toString(8),
    DEC: dec.toString(10),
    HEX: dec.toString(16).toUpperCase(),
  };
}

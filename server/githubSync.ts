import fs from 'fs';
import path from 'path';
import type { NexaEndpointDef } from '../src/data/nexaEndpoints.ts';
import type { NexaSnippetItem } from '../src/data/nexaSnippets.ts';

export interface GitHubSyncResult {
  localUpdated: boolean;
  githubConfigured: boolean;
  githubPushed: boolean;
  filesUpdated: string[];
  message: string;
}

function serializeEndpointsTs(endpoints: NexaEndpointDef[], folders: string[], syncedAt: string): string {
  const freeCount = endpoints.filter((e) => !e.needKey).length;
  const needKeyCount = endpoints.length - freeCount;
  return `// Full endpoint catalog exclusively synced from https://api.nexadev.my.id
// Total: ${endpoints.length} endpoints (${freeCount} public free, ${needKeyCount} needKey via /home)
// Last auto-sync: ${syncedAt}

export interface NexaParamDef {
  name: string;
  type: 'text' | 'number' | 'boolean';
  required: boolean;
  placeholder: string;
  defaultValue: string;
}

export interface NexaEndpointDef {
  id: string;
  name: string;
  method: 'GET' | 'POST';
  path: string;
  folder: string;
  subfolder: string;
  description: string;
  outputType: string;
  needKey: boolean;
  keyParam: string;
  keyDesc: string;
  example: string;
  params: NexaParamDef[];
  updatedAt: string;
}

export const NEXA_API_BASE = 'https://api.nexadev.my.id';
export const NEXA_DASHBOARD_URL = 'https://api.nexadev.my.id/home';
export const NEXA_CODE_BASE = 'https://code.nexadev.my.id';

export const NEXA_FOLDERS: string[] = ${JSON.stringify(folders, null, 2)};

export const NEXA_ENDPOINTS: NexaEndpointDef[] = ${JSON.stringify(endpoints, null, 2)};
`;
}

function serializeSnippetsTs(snippets: NexaSnippetItem[], syncedAt: string): string {
  return `// Baseline snippet catalog exclusively synced from https://code.nexadev.my.id/?view=snippets
// Total: ${snippets.length} unique snippets
// Last auto-sync: ${syncedAt}

export interface NexaSnippetItem {
  id: string;
  source: 'nexa';
  sourceLabel: 'Nexa Code';
  slug: string;
  title: string;
  category: string;
  language: string;
  description: string;
  preview: string;
}

export const NEXA_BASELINE_SNIPPETS: NexaSnippetItem[] = ${JSON.stringify(snippets, null, 2)};
`;
}

async function pushFileToGitHub(opts: {
  token: string;
  repo: string;
  branch: string;
  filePath: string;
  content: string;
  commitMessage: string;
}): Promise<void> {
  const apiUrl = `https://api.github.com/repos/${opts.repo}/contents/${opts.filePath}`;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${opts.token}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'GalaxyHub-Updater/3.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  let existingSha: string | undefined;
  const getResp = await fetch(`${apiUrl}?ref=${encodeURIComponent(opts.branch)}`, {
    headers,
    signal: AbortSignal.timeout(10_000),
  });
  if (getResp.ok) {
    const info = (await getResp.json()) as { sha?: string };
    if (typeof info.sha === 'string') existingSha = info.sha;
  }

  const putBody: Record<string, string> = {
    message: opts.commitMessage,
    content: Buffer.from(opts.content, 'utf8').toString('base64'),
    branch: opts.branch,
  };
  if (existingSha) putBody.sha = existingSha;

  const putResp = await fetch(apiUrl, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(putBody),
    signal: AbortSignal.timeout(15_000),
  });

  if (!putResp.ok) {
    const errText = await putResp.text().catch(() => '');
    throw new Error(`GitHub API HTTP ${putResp.status}: ${errText.slice(0, 180)}`);
  }
}

export async function syncCatalogToSourceAndGitHub(params: {
  endpoints: NexaEndpointDef[];
  folders: string[];
  snippets: NexaSnippetItem[];
  syncedAt: string;
  summary: string;
}): Promise<GitHubSyncResult> {
  const endpointsContent = serializeEndpointsTs(params.endpoints, params.folders, params.syncedAt);
  const snippetsContent = serializeSnippetsTs(params.snippets, params.syncedAt);

  const filesUpdated: string[] = [];
  let localUpdated = false;

  // 1. Update local source files when running in writable environment (dev/local)
  if (!process.env.VERCEL && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
    try {
      const epPath = path.resolve(process.cwd(), 'src', 'data', 'nexaEndpoints.ts');
      const snipPath = path.resolve(process.cwd(), 'src', 'data', 'nexaSnippets.ts');
      fs.writeFileSync(epPath, endpointsContent, 'utf8');
      fs.writeFileSync(snipPath, snippetsContent, 'utf8');
      filesUpdated.push('src/data/nexaEndpoints.ts', 'src/data/nexaSnippets.ts');
      localUpdated = true;
    } catch {
      localUpdated = false;
    }
  }

  // 2. Push directly to Admin's GitHub repository if GITHUB_TOKEN & GITHUB_REPO are configured
  const token = (process.env.GITHUB_TOKEN || '').trim();
  const repo = (process.env.GITHUB_REPO || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');
  const branch = (process.env.GITHUB_BRANCH || 'main').trim() || 'main';

  if (!token || !repo || !repo.includes('/')) {
    return {
      localUpdated,
      githubConfigured: false,
      githubPushed: false,
      filesUpdated,
      message: localUpdated
        ? 'Update berhasil diterapkan ke web & file sumber lokal. Isi GITHUB_TOKEN & GITHUB_REPO di .env/Vercel agar ikut ter-commit otomatis ke GitHub.'
        : 'Update berhasil diterapkan ke database web. Isi GITHUB_TOKEN & GITHUB_REPO di Vercel Environment Variables untuk auto-commit ke GitHub Admin.',
    };
  }

  try {
    await pushFileToGitHub({
      token,
      repo,
      branch,
      filePath: 'src/data/nexaEndpoints.ts',
      content: endpointsContent,
      commitMessage: `chore(sync): auto-update NexaDev endpoints (${params.summary})`,
    });
    await pushFileToGitHub({
      token,
      repo,
      branch,
      filePath: 'src/data/nexaSnippets.ts',
      content: snippetsContent,
      commitMessage: `chore(sync): auto-update NexaDev snippets (${params.summary})`,
    });
    return {
      localUpdated,
      githubConfigured: true,
      githubPushed: true,
      filesUpdated: ['src/data/nexaEndpoints.ts', 'src/data/nexaSnippets.ts'],
      message: `Update berhasil diterapkan ke web & otomatis ter-commit ke GitHub (${repo}@${branch})!`,
    };
  } catch (err) {
    return {
      localUpdated,
      githubConfigured: true,
      githubPushed: false,
      filesUpdated,
      message: `Update web berhasil, namun push GitHub gagal: ${err instanceof Error ? err.message : 'Error tidak diketahui'}.`,
    };
  }
}

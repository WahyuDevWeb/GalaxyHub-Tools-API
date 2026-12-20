import type { Request, Response } from 'express';

let cachedApp: ((req: Request, res: Response) => unknown) | null = null;
let loadError: string | null = null;

export default async function handler(req: Request, res: Response) {
  if (!cachedApp && !loadError) {
    try {
      const mod = await import('../server/app.ts');
      cachedApp = mod.createApp();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('Failed to bootstrap Express API app:', err);
      loadError = msg;
    }
  }

  if (!cachedApp) {
    res.status(500).json({
      error: 'Server API gagal diinisialisasi. Periksa log deployment Vercel.',
      detail: process.env.NODE_ENV === 'production' ? undefined : loadError,
    });
    return;
  }

  try {
    return cachedApp(req, res);
  } catch (err) {
    console.error('Unhandled API handler error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Terjadi kesalahan internal pada server API.' });
    }
  }
}

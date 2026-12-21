import type { Request, Response } from 'express';
import { createApp } from '../server/app.ts';

let cachedApp: ((req: Request, res: Response) => unknown) | null = null;
let loadError: string | null = null;

try {
  cachedApp = createApp();
} catch (err) {
  loadError = err instanceof Error ? err.message : String(err);
  console.error('Failed to bootstrap Express API app:', err);
}

export default function handler(req: Request, res: Response) {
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

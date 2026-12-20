import fs from 'fs';
import path from 'path';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';

function readProjectId(): string {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as { projectId?: unknown };
      if (typeof parsed.projectId === 'string' && parsed.projectId.trim()) {
        return parsed.projectId.trim();
      }
    }
  } catch {
    // Ignore read errors on serverless cold starts and fall back to env vars
  }
  return (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    'forward-pivot-qm2sj'
  ).trim();
}

let cachedAuth: Auth | null = null;
try {
  const adminApp = getApps().length
    ? getApp()
    : initializeApp({
        projectId: readProjectId(),
      });
  cachedAuth = getAuth(adminApp);
} catch (err) {
  console.warn(
    'firebase-admin initialization skipped; falling back to Identity Toolkit verification:',
    err instanceof Error ? err.message : String(err)
  );
  cachedAuth = null;
}

export const adminAuth = cachedAuth;

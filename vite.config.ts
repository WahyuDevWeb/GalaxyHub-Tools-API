import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), '');
  const readPublic = (key: string, viteKey: string) =>
    (process.env[key] || env[key] || process.env[viteKey] || env[viteKey] || '').trim();

  return {
    define: {
      'import.meta.env.VITE_FIREBASE_API_KEY': JSON.stringify(
        readPublic('FIREBASE_API_KEY', 'VITE_FIREBASE_API_KEY')
      ),
      'import.meta.env.VITE_FIREBASE_AUTH_DOMAIN': JSON.stringify(
        readPublic('FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_AUTH_DOMAIN')
      ),
      'import.meta.env.VITE_FIREBASE_PROJECT_ID': JSON.stringify(
        readPublic('FIREBASE_PROJECT_ID', 'VITE_FIREBASE_PROJECT_ID')
      ),
      'import.meta.env.VITE_FIREBASE_STORAGE_BUCKET': JSON.stringify(
        readPublic('FIREBASE_STORAGE_BUCKET', 'VITE_FIREBASE_STORAGE_BUCKET')
      ),
      'import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID': JSON.stringify(
        readPublic('FIREBASE_MESSAGING_SENDER_ID', 'VITE_FIREBASE_MESSAGING_SENDER_ID')
      ),
      'import.meta.env.VITE_FIREBASE_APP_ID': JSON.stringify(
        readPublic('FIREBASE_APP_ID', 'VITE_FIREBASE_APP_ID')
      ),
      'import.meta.env.VITE_FIREBASE_DATABASE_ID': JSON.stringify(
        readPublic('FIREBASE_DATABASE_ID', 'VITE_FIREBASE_DATABASE_ID')
      ),
    },
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react', 'framer-motion'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

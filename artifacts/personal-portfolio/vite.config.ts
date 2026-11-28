import path from 'path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import { publicClaimsOnly } from '../../lib/website-claims/vite-public-claims.ts';
import { staticPageMetadata } from '../../lib/website-metadata/vite-page-metadata.ts';
import { PORTFOLIO_METADATA } from './src/data/site.ts';

const rawPort = process.env.PORT || '5174';
const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH || '/';

export default defineConfig({
  base: basePath,
  plugins: [
    publicClaimsOnly(),
    react(),
    tailwindcss(),
    staticPageMetadata(PORTFOLIO_METADATA),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      // The copied rules engine imports node:fs and node:path; the browser build gets stand-ins (src/tools/rules-engine).
      'node:fs': path.resolve(import.meta.dirname, 'src/tools/rules-engine/browser-file-system.js'),
      'node:path': path.resolve(import.meta.dirname, 'src/tools/rules-engine/browser-path.js'),
    },
    dedupe: ['react', 'react-dom'],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/public'),
    emptyOutDir: true,
  },
  server: {
    port,
    strictPort: true,
    host: '0.0.0.0',
    allowedHosts: true,
    fs: {
      strict: true,
    },
  },
  preview: {
    port,
    host: '0.0.0.0',
    allowedHosts: true,
  },
});

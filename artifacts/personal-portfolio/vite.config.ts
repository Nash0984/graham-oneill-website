import path from 'path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';
import { publicClaimsOnly } from '../../lib/website-claims/vite-public-claims.ts';
import { staticPageMetadata } from '../../lib/website-metadata/vite-page-metadata.ts';
import { PORTFOLIO_METADATA } from './src/data/site.ts';
import { OFFLINE_FILE } from './src/tools/medical-exemption-form-checker/form-checker.ts';
import { offlinePage } from './src/tools/medical-exemption-form-checker/offline-page.ts';

/** Builds the form checker's offline copy, one HTML file, from the same data as its page. */
function offlineFormChecker(): Plugin {
  return {
    name: 'offline-form-checker',
    configureServer(server) {
      server.middlewares.use(`/${OFFLINE_FILE}`, (_request, response) => {
        response.setHeader('Content-Type', 'text/html; charset=utf-8');
        response.end(offlinePage());
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: OFFLINE_FILE, source: offlinePage() });
    },
  };
}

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
    offlineFormChecker(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      // Icons that USWDS component CSS points at (alert, radio tile, select arrow).
      '@uswds-dist': path.resolve(import.meta.dirname, 'node_modules/@uswds/uswds/dist'),
      // The copied qc_platform code imports node:fs, node:crypto and z3-solver; the browser build gets
      // stand-ins (src/tools/rules-engine) that fail loudly if a tool ever calls them.
      'node:fs': path.resolve(import.meta.dirname, 'src/tools/rules-engine/browser-file-system.js'),
      'node:crypto': path.resolve(import.meta.dirname, 'src/tools/rules-engine/browser-crypto.js'),
      'z3-solver': path.resolve(import.meta.dirname, 'src/tools/rules-engine/z3-solver-stand-in.js'),
    },
    dedupe: ['react', 'react-dom'],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/public'),
    emptyOutDir: true,
    rolldownOptions: {
      output: {
        codeSplitting: {
          // The screening results read the shared SNAP worksheet rules and check them with qc_platform's copied rules
          // engine. Each loads beside the results in a chunk of its own, so no chunk passes the 500 kB warning
          // (Vite 8 chunking strategy: rolldownOptions.output.codeSplitting).
          groups: [
            { name: 'snap-worksheet-rules', test: /\/src\/tools\/benefit-and-tax-rules\/snap-worksheet-rules\.json$/ },
            { name: 'qc-platform-snap-worksheet', test: /\/src\/tools\/rules-engine\// },
          ],
        },
      },
    },
  },
  css: {
    preprocessorOptions: {
      // USWDS component partials, imported by src/styles/uswds-tools.scss.
      scss: {
        api: 'modern-compiler',
        loadPaths: [path.resolve(import.meta.dirname, 'node_modules/@uswds/uswds/packages')],
        quietDeps: true,
        silenceDeprecations: ['import', 'global-builtin'],
      },
    },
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

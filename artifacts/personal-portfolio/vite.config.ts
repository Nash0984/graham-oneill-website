import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import path from 'path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { publicClaimsOnly } from '../../lib/website-claims/vite-public-claims.ts';
import { staticPageMetadata } from '../../lib/website-metadata/vite-page-metadata.ts';
import { PORTFOLIO_METADATA } from './src/data/site.ts';
import { OFFLINE_FILE } from './src/tools/medical-exemption-form-checker/form-checker.ts';
import { offlinePage } from './src/tools/medical-exemption-form-checker/offline-page.ts';
import { FORM_READER_FILES, FORM_READER_FOLDER } from './src/tools/medical-exemption-form-checker/form-reader-files.ts';

/** Inject preload links for the two primary non-italic WOFF2 fonts into index.html before staticPageMetadata fans it out. */
function preloadPrimaryFonts(): Plugin {
  const PRIMARY_FONT_PATTERNS = [
    /source-sans-3-v\d+-latin-[^.]+\.woff2$/,
    /source-serif-4-v\d+-latin-[^.]+\.woff2$/,
  ];
  return {
    name: 'preload-primary-fonts',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const entry = bundle['index.html'];
        if (entry?.type !== 'asset' || typeof entry.source !== 'string') return;
        const base = this.environment.config.base;
        const fontFiles = Object.keys(bundle)
          .filter((fileName) => !fileName.includes('italic') && PRIMARY_FONT_PATTERNS.some((pattern) => pattern.test(fileName)))
          .sort();
        if (fontFiles.length === 0) return;
        const links = fontFiles
          .map((fileName) => `    <link rel="preload" as="font" type="font/woff2" href="${base}${fileName}" crossorigin />`)
          .join('\n');
        entry.source = entry.source.replace(/[ \t]*<\/head>/, `${links}\n  </head>`);
      },
    },
  };
}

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

/** The folder of an npm package, found from this project or, for a package one of them depends on, from tesseract.js. */
function packageFolder(name: string): string {
  const fromHere = createRequire(path.resolve(import.meta.dirname, 'package.json'));
  try {
    return path.dirname(fromHere.resolve(`${name}/package.json`));
  } catch {
    return path.dirname(createRequire(fromHere.resolve('tesseract.js/package.json')).resolve(`${name}/package.json`));
  }
}

/**
 * Serves the form reader's OCR and PDF files from this site, at /form-reader/, in development and in the build, so
 * the form checker loads nothing from another site. The files come from their npm packages, so none is committed.
 */
function formReaderFiles(): Plugin {
  const source = (entry: (typeof FORM_READER_FILES)[number]) => path.join(packageFolder(entry.from), entry.file);
  return {
    name: 'form-reader-files',
    configureServer(server) {
      server.middlewares.use(`/${FORM_READER_FOLDER}/`, (request, response, next) => {
        const entry = FORM_READER_FILES.find((file) => `/${file.served}` === request.url?.split('?')[0]);
        if (!entry) { next(); return; }
        response.setHeader('Content-Type', entry.served.endsWith('.wasm') ? 'application/wasm' : entry.served.endsWith('.gz') ? 'application/gzip' : entry.served.endsWith('.txt') ? 'text/plain; charset=utf-8' : 'text/javascript');
        response.end(readFileSync(source(entry)));
      });
    },
    generateBundle() {
      FORM_READER_FILES.forEach((entry) => {
        this.emitFile({ type: 'asset', fileName: `${FORM_READER_FOLDER}/${entry.served}`, source: readFileSync(source(entry)) });
      });
    },
  };
}

function findPackageDir(name: string): string {
  const candidates = [
    path.resolve(import.meta.dirname, 'node_modules', name),
    path.resolve(import.meta.dirname, '../../node_modules', name),
  ];
  return candidates.find((dir) => existsSync(dir)) ?? candidates[0];
}

const uswdsDir = findPackageDir('@uswds/uswds');
const rawPort = process.env.PORT || '3000';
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
    preloadPrimaryFonts(),
    staticPageMetadata(PORTFOLIO_METADATA),
    offlineFormChecker(),
    formReaderFiles(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      // Icons that USWDS component CSS points at (alert, radio tile, select arrow).
      '@uswds-dist': path.resolve(uswdsDir, 'dist'),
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
          // Keep heavy dependencies and rule bundles in named chunks so initial routes stay small
          // (Vite 8 chunking strategy: rolldownOptions.output.codeSplitting).
          groups: [
            { name: 'ableplayer', test: /\/node_modules\/ableplayer\// },
            { name: 'glossary-data', test: /\/src\/tools\/plain-language-public-benefits-glossary\/(?:schema\/|lint_engine\.js)/ },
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
        loadPaths: [path.resolve(uswdsDir, 'packages')],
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

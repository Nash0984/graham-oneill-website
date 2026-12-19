// Renders a planned film with Remotion: bundles the composition in film/, points it at the footage and the site's
// fonts, and writes an H.264 MP4 (no sound) or a few still frames for a look before the full render.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';

const here = path.dirname(fileURLToPath(import.meta.url));
const filmDir = path.join(here, 'film');
const fontsDir = path.resolve(here, '../../src/assets/fonts');

/** Constant rate factor of the finished video. The footage went through H.264 once at 18; this is the second and last pass. */
export const FINAL_CRF = 29;

/** The browser Remotion draws with: the Chromium Playwright already installed, so no second browser is downloaded. */
function browserExecutable() {
  return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || chromium.executablePath();
}

/** Bundles the composition with the footage and fonts as its public folder. Returns the bundle location and a cleanup. */
export async function prepareBundle(footagePath, workDir) {
  const publicDir = path.join(workDir, 'public');
  rmSync(publicDir, { recursive: true, force: true });
  mkdirSync(path.join(publicDir, 'fonts'), { recursive: true });
  cpSync(footagePath, path.join(publicDir, 'footage.mp4'));
  for (const font of ['source-sans-3-v20-latin.woff2', 'source-serif-4-v15-latin.woff2']) cpSync(path.join(fontsDir, font), path.join(publicDir, 'fonts', font));
  const serveUrl = await bundle({
    entryPoint: path.join(filmDir, 'src/index.ts'),
    publicDir,
    outDir: path.join(workDir, 'bundle'),
    webpackOverride: (config) => ({ ...config, resolve: { ...config.resolve, alias: { ...config.resolve?.alias, '@': path.join(filmDir, 'src') } } }),
  });
  return serveUrl;
}

const common = (serveUrl, props) => ({ serveUrl, inputProps: props, browserExecutable: browserExecutable(), logLevel: 'warn' });

/** Renders the finished video. */
export async function renderFilm({ props, footagePath, outPath, workDir = path.join(os.tmpdir(), 'tool-film') }) {
  renderFilm.step = -1;
  const serveUrl = await prepareBundle(footagePath, workDir);
  const composition = await selectComposition({ ...common(serveUrl, props), id: 'ToolFilm' });
  await renderMedia({
    ...common(serveUrl, props), composition, outputLocation: outPath, codec: 'h264', crf: FINAL_CRF, pixelFormat: 'yuv420p',
    // PNG frames and a bt709 tag give limited-range yuv420p that every browser decodes alike; the default left a full-range
    // file that Chromium drew with blown-out light colours (the page background read 255 for 240).
    colorSpace: 'bt709', imageFormat: 'png',
    x264Preset: 'slow', muted: true,
    onProgress: ({ progress }) => { const step = Math.floor(progress * 10); if (step > (renderFilm.step ?? -1)) { renderFilm.step = step; console.log(`  render ${step * 10}%`); } }, concurrency: Math.max(1, Math.min(4, os.cpus().length)),
  });
  return outPath;
}

/** Renders single frames, for looking at the first, settled and last frame of each beat before the whole render. */
export async function renderStills({ props, footagePath, frames, outDir, workDir = path.join(os.tmpdir(), 'tool-film') }) {
  const serveUrl = await prepareBundle(footagePath, workDir);
  const composition = await selectComposition({ ...common(serveUrl, props), id: 'ToolFilm' });
  mkdirSync(outDir, { recursive: true });
  const written = [];
  for (const frame of frames) {
    const output = path.join(outDir, `frame-${String(frame).padStart(5, '0')}.jpg`);
    await renderStill({ ...common(serveUrl, props), composition, frame, output, imageFormat: 'jpeg', jpegQuality: 88 });
    written.push(output);
  }
  return written;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log('Use record-tool-videos.mjs; this file renders a planned film.');

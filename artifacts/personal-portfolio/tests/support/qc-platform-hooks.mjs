// Lets Node run the copied qc_platform modules the way qc_platform runs them. Its TypeScript files import
// each other as ".js" (resolved to ".ts" by tsx there and by Vite here), use parameter properties that Node's
// type stripping refuses, and import the z3-solver package for the second engine, which the site does not
// install. These hooks map the ".js" names, compile the copied files with Vite's esbuild (as the browser
// build does) and point z3-solver at the same stand-in the browser build uses.
import { createRequire, registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const requireFromVite = createRequire(createRequire(import.meta.url).resolve('vite'));
const { transformSync } = requireFromVite('esbuild');

const COPY = new URL('../../src/tools/rules-engine/qc-platform/', import.meta.url).href;
const Z3_STAND_IN = new URL('../../src/tools/rules-engine/z3-solver-stand-in.js', import.meta.url).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'z3-solver') return { url: Z3_STAND_IN, shortCircuit: true };
    if (context.parentURL?.startsWith(COPY) && specifier.startsWith('.') && specifier.endsWith('.js')) {
      const asTs = new URL(specifier.replace(/\.js$/, '.ts'), context.parentURL);
      if (existsSync(fileURLToPath(asTs))) return { url: asTs.href, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.startsWith(COPY) && url.endsWith('.ts')) {
      const { code } = transformSync(readFileSync(fileURLToPath(url), 'utf8'), { loader: 'ts', format: 'esm', sourcefile: url });
      return { format: 'module', source: code, shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});
